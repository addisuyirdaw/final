const Staff = require('../models/Staff');

const AMHARIC_TEXT = /[\u1200-\u137F]/;
const LATIN_TEXT = /[A-Za-z]/;

const POSITIONS = [
  {
    key: 'president',
    label: 'Student Union President',
    pageGroup: 'student_union',
    officialTitle: 'Student Union President',
    priority: 1,
  },
  {
    key: 'studentDean',
    label: 'Student Services Dean',
    pageGroup: 'student_services',
    officialTitle: 'Dean of Student Affairs',
    priority: 1,
  },
];

const hasAmharicOnlyText = (value) =>
  AMHARIC_TEXT.test(String(value || '')) && !LATIN_TEXT.test(String(value || ''));

const hasExactOfficialTitle = (position, record) =>
  String(record.title || '').trim().toLocaleLowerCase() ===
  position.officialTitle.toLocaleLowerCase();

function getCertificateSignatoryPosition(pageGroup, title) {
  return POSITIONS.find(
    (position) =>
      position.pageGroup === pageGroup &&
      hasExactOfficialTitle(position, { title })
  ) || null;
}

async function getCertificateSignatoryManagementRecords({
  StaffModel = Staff,
} = {}) {
  return Promise.all(
    POSITIONS.map(async (position) => {
      const activeRecords = await StaffModel.find({
        pageGroup: position.pageGroup,
        isActive: true,
      })
        .select('_id name nameAm title titleAm signatureUrl priority pageGroup isActive')
        .lean();
      const records = activeRecords.filter((record) =>
        hasExactOfficialTitle(position, record)
      );
      return {
        position,
        matchCount: records.length,
        records,
      };
    })
  );
}

async function validateCertificateSignatoryForManagement(
  staffId,
  { StaffModel = Staff } = {}
) {
  const record = await StaffModel.findById(staffId).lean();
  if (!record) {
    return { error: { status: 404, message: 'Staff record not found.' } };
  }

  const position = getCertificateSignatoryPosition(record.pageGroup, record.title);
  if (!position) {
    return {
      error: {
        status: 409,
        message: 'Only canonical certificate signatory positions can be managed here.',
      },
    };
  }
  if (record.isActive !== true) {
    return {
      error: {
        status: 409,
        message: 'The certificate signatory record must be active before it can be updated.',
      },
    };
  }

  const activeRecords = await StaffModel.find({
    pageGroup: position.pageGroup,
    isActive: true,
  })
    .select('_id title priority')
    .lean();
  const exactMatches = activeRecords.filter((candidate) =>
    hasExactOfficialTitle(position, candidate)
  );
  if (
    exactMatches.length !== 1 ||
    String(exactMatches[0]?._id) !== String(record._id)
  ) {
    return {
      error: {
        status: 409,
        message: `Expected exactly one active ${position.label} record with the official title "${position.officialTitle}" in pageGroup=${position.pageGroup}. Resolve duplicate or inactive records before saving.`,
      },
    };
  }

  return { position, record };
}

const resolvePosition = (position, records, missing) => {
  const titleMatches = records.filter((record) =>
    hasExactOfficialTitle(position, record)
  );

  if (titleMatches.length === 0) {
    const priorityOneRecords = records.filter(
      (record) => Number(record.priority) === position.priority
    );
    missing.push(
      priorityOneRecords.length > 0
        ? `The active ${position.pageGroup}, priority=${position.priority} position is claimed by a record with a different title; review the conflict and exact-title record before certificate issuance.`
        : `No active ${position.label} record with exact title "${position.officialTitle}" is configured in pageGroup=${position.pageGroup}.`
    );
    return null;
  }
  if (titleMatches.length > 1) {
    missing.push(
      `Multiple active ${position.label} records with exact title "${position.officialTitle}" match pageGroup=${position.pageGroup}; deactivate former or duplicate records so exactly one remains.`
    );
    return null;
  }
  const record = titleMatches[0];
  const priorityOneRecords = records.filter(
    (candidate) => Number(candidate.priority) === position.priority
  );
  if (
    Number(record.priority) !== position.priority &&
    priorityOneRecords.length > 0
  ) {
    missing.push(
      `The active ${position.pageGroup}, priority=${position.priority} position is claimed by another record; resolve the competing official before certificate issuance.`
    );
    return null;
  }
  if (Number(record.priority) !== position.priority) {
    missing.push(
      `The active ${position.label} record has priority=${record.priority}, not ${position.priority}. Review and run the explicit certificate signatory configuration command before issuing certificates.`
    );
    return null;
  }

  if (priorityOneRecords.length > 1) {
    missing.push(
      `The ${position.pageGroup}, priority=${position.priority} position has competing active records; deactivate former or duplicate officials before certificate issuance.`
    );
    return null;
  }

  const signer = {
    name: String(record.name || '').trim(),
    nameAm: String(record.nameAm || '').trim(),
    title: String(record.title || '').trim(),
    titleAm: String(record.titleAm || '').trim(),
    signatureUrl: String(record.signatureUrl || '').trim(),
  };

  if (!signer.name) missing.push(`${position.label} record is missing the registered English name.`);
  if (!signer.title) missing.push(`${position.label} record is missing the official English title.`);
  if (!hasAmharicOnlyText(signer.nameAm)) {
    missing.push(`${position.label} record needs a configured Amharic name without English text.`);
  }
  if (!hasAmharicOnlyText(signer.titleAm)) {
    missing.push(`${position.label} record needs a configured Amharic title without English text.`);
  }
  if (!signer.signatureUrl) {
    missing.push(`${position.label} record needs its authorized signature URL.`);
  }

  return signer;
};

async function resolveCurrentCertificateSignatories() {
  const positionRecords = await Promise.all(
    POSITIONS.map((position) =>
      Staff.find({
        pageGroup: position.pageGroup,
        isActive: true,
      })
        .select('name nameAm title titleAm signatureUrl priority')
        .lean()
    )
  );
  const missing = [];
  const signatories = {};

  POSITIONS.forEach((position, index) => {
    signatories[position.key] = resolvePosition(position, positionRecords[index], missing);
  });

  return {
    signatories: missing.length ? null : signatories,
    missing,
  };
}

module.exports = {
  CERTIFICATE_SIGNATORY_POSITIONS: POSITIONS,
  getCertificateSignatoryPosition,
  getCertificateSignatoryManagementRecords,
  validateCertificateSignatoryForManagement,
  resolveCurrentCertificateSignatories,
};
