const Staff = require('../models/Staff');
const SystemConfig = require('../models/SystemConfig');

const SIGNATORY_ROLES = {
  studentUnionPresident: 'student_union_president',
  studentServicesDean: 'student_services_dean',
};

const ROLE_AMHARIC = {
  'Active Member': 'ንቁ አባል',
  'Club Representative': 'የክለብ ተወካይ',
};

const containsAmharic = (value) => /[\u1200-\u137F]/.test(String(value || ''));

function isAllowedSignatureUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const url = value.trim();
  if (url.startsWith('/uploads/')) return true;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

async function resolveCertificateSignatories() {
  const records = await Staff.find({
    isActive: true,
    certificateSignatoryRole: { $in: Object.values(SIGNATORY_ROLES) },
  }).lean();

  const errors = [];
  const resolved = {};
  for (const [key, role] of Object.entries(SIGNATORY_ROLES)) {
    const matches = records.filter((record) => record.certificateSignatoryRole === role);
    if (matches.length !== 1) {
      errors.push(matches.length
        ? `Exactly one active ${role.replaceAll('_', ' ')} profile must be assigned.`
        : `An active ${role.replaceAll('_', ' ')} profile is not configured.`);
      continue;
    }

    const person = matches[0];
    if (!person.name?.trim() || !person.title?.trim()) errors.push(`${role} requires an English name and title.`);
    if (!containsAmharic(person.nameAm) || !containsAmharic(person.titleAm)) {
      errors.push(`${role} requires an official Amharic name and title.`);
    }
    if (!isAllowedSignatureUrl(person.signatureUrl)) {
      errors.push(`${role} requires an authorized HTTPS or uploaded signature image.`);
    }
    resolved[key] = {
      name: person.name?.trim() || '',
      nameAm: person.nameAm?.trim() || '',
      title: person.title?.trim() || '',
      titleAm: person.titleAm?.trim() || '',
      signatureUrl: person.signatureUrl?.trim() || '',
    };
  }

  return { signatories: resolved, errors };
}

function formatCertificateDate(date, calendar = 'gregory') {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  const formatter = new Intl.DateTimeFormat(
    calendar === 'ethiopic' ? 'en-GB-u-ca-ethiopic' : 'en-GB',
    { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }
  );
  const parts = Object.fromEntries(
    formatter.formatToParts(parsed).map((part) => [part.type, part.value])
  );
  return `${parts.day}/${parts.month}/${parts.year}${calendar === 'ethiopic' ? ' ዓ.ም' : ' G.C'}`;
}

async function evaluateCertificateEligibility(club, userId) {
  const cfg = await SystemConfig.findOne({ _key: 'global' }).lean();
  const ruleFlags = {
    graduationYearRequired: cfg?.graduationYearRequired ?? true,
    activeMemberRequired: cfg?.activeMemberRequired ?? true,
    attendanceRatioRequired: cfg?.attendanceRatioRequired ?? true,
    portalActivityRequired: cfg?.portalActivityRequired ?? true,
  };
  const isRepresentative = String(club.leadership?.president || '') === String(userId);
  const member = (club.members || []).find(
    (item) => item.user && String(item.user) === String(userId) && item.status === 'approved'
  );
  if (!member && !isRepresentative) {
    return {
      eligible: false,
      message: 'Student is not an approved member or club president.',
      member: null,
      isRepresentative: false,
      ruleFlags,
      gates: {},
      attended: 0,
      totalEvents: club.totalEventsHeld || 0,
      required: club.minAttendanceForCertificate ?? 75,
      percentage: 0,
    };
  }

  const totalEvents = club.totalEventsHeld || 0;
  const attended = member?.attendanceCount || 0;
  const required = club.minAttendanceForCertificate ?? 75;
  const percentage = totalEvents > 0 ? Math.round((attended / totalEvents) * 100) : 0;
  const certsEnabled = club.certificateDownloadEnabled !== false;
  const gates = {
    graduationYear: !ruleFlags.graduationYearRequired,
    activeMember: !ruleFlags.activeMemberRequired || Boolean(member || isRepresentative),
    attendance: !ruleFlags.attendanceRatioRequired || isRepresentative || percentage >= required,
    portalActivity: !ruleFlags.portalActivityRequired,
  };
  const missingRequirements = [];
  if (!certsEnabled) missingRequirements.push('Certificate issuance is paused for this club.');
  if (!gates.activeMember) missingRequirements.push('An approved club membership is required.');
  if (!gates.attendance) {
    missingRequirements.push(`Minimum club attendance is ${required}%; current attendance is ${percentage}%.`);
  }
  if (!gates.graduationYear) {
    missingRequirements.push('The configured graduation-year requirement cannot be verified until an approved verification rule is configured.');
  }
  if (!gates.portalActivity) {
    missingRequirements.push('The configured portal-activity requirement cannot be verified until an approved activity measure is configured.');
  }

  return {
    eligible: certsEnabled && Object.values(gates).every(Boolean),
    message: missingRequirements.join(' '),
    missingRequirements,
    member,
    isRepresentative,
    ruleFlags,
    gates,
    attended,
    totalEvents,
    required,
    percentage: isRepresentative ? 100 : percentage,
  };
}

function buildCertificatePresentation({ student, club, eligibility, signatories, issueDate = new Date() }) {
  const joinedAt = eligibility.member?.joinedAt || eligibility.member?.createdAt;
  const role = eligibility.isRepresentative ? 'Club Representative' : 'Active Member';
  return {
    certificate_id: '',
    verification_code: '',
    verification_url: '',
    issue_date: issueDate,
    recipient_name_en: student.name || '',
    recipient_name_am: student.nameAm || '',
    club_name_en: club.name || '',
    club_name_am: club.nameAm || '',
    student_role_en: role,
    student_role_am: ROLE_AMHARIC[role],
    start_date_gc: formatCertificateDate(joinedAt),
    end_date_gc: formatCertificateDate(issueDate),
    start_date_ec: formatCertificateDate(joinedAt, 'ethiopic'),
    end_date_ec: formatCertificateDate(issueDate, 'ethiopic'),
    roles: {
      left_slot: {
        title_en: signatories.studentUnionPresident.title,
        title_am: signatories.studentUnionPresident.titleAm,
        current_name_en: signatories.studentUnionPresident.name,
        current_name_am: signatories.studentUnionPresident.nameAm,
        signature_url: signatories.studentUnionPresident.signatureUrl,
      },
      right_slot: {
        title_en: signatories.studentServicesDean.title,
        title_am: signatories.studentServicesDean.titleAm,
        current_name_en: signatories.studentServicesDean.name,
        current_name_am: signatories.studentServicesDean.nameAm,
        signature_url: signatories.studentServicesDean.signatureUrl,
      },
    },
  };
}

function certificateToPresentation(certificate) {
  const president = certificate.signatories?.studentUnionPresident || {};
  const dean = certificate.signatories?.studentServicesDean || {};
  return {
    certificate_id: certificate.certificateNumber || '',
    verification_code: certificate.verificationCode || '',
    verification_url: '',
    issue_date: certificate.issueDate || null,
    recipient_name_en: certificate.studentName || '',
    recipient_name_am: certificate.studentNameAm || '',
    club_name_en: certificate.clubName || '',
    club_name_am: certificate.clubNameAm || '',
    student_role_en: certificate.role || '',
    student_role_am: certificate.roleAm || '',
    start_date_gc: certificate.startDateGC || '',
    end_date_gc: certificate.endDateGC || '',
    start_date_ec: certificate.startDateEC || '',
    end_date_ec: certificate.endDateEC || '',
    roles: {
      left_slot: {
        title_en: president.title || '',
        title_am: president.titleAm || '',
        current_name_en: president.name || '',
        current_name_am: president.nameAm || '',
        signature_url: president.signatureUrl || '',
      },
      right_slot: {
        title_en: dean.title || '',
        title_am: dean.titleAm || '',
        current_name_en: dean.name || '',
        current_name_am: dean.nameAm || '',
        signature_url: dean.signatureUrl || '',
      },
    },
  };
}

module.exports = {
  ROLE_AMHARIC,
  buildCertificatePresentation,
  certificateToPresentation,
  containsAmharic,
  evaluateCertificateEligibility,
  formatCertificateDate,
  isAllowedSignatureUrl,
  resolveCertificateSignatories,
};
