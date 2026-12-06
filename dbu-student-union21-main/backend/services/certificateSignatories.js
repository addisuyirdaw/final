const Staff = require('../models/Staff');

const AMHARIC_TEXT = /[\u1200-\u137F]/;
const LATIN_TEXT = /[A-Za-z]/;

const POSITIONS = [
  {
    key: 'president',
    label: 'Student Union President',
    pageGroup: 'student_union',
    priority: 1,
  },
  {
    key: 'studentDean',
    label: 'Student Services Dean',
    pageGroup: 'student_services',
    priority: 1,
  },
];

const hasAmharicOnlyText = (value) =>
  AMHARIC_TEXT.test(String(value || '')) && !LATIN_TEXT.test(String(value || ''));

const resolvePosition = (position, records, missing) => {
  if (records.length === 0) {
    missing.push(
      `No active ${position.label} record is configured (pageGroup=${position.pageGroup}, priority=${position.priority}).`
    );
    return null;
  }
  if (records.length > 1) {
    missing.push(
      `Multiple active ${position.label} records match pageGroup=${position.pageGroup}, priority=${position.priority}; deactivate former or duplicate records so exactly one remains.`
    );
    return null;
  }

  const record = records[0];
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
        priority: position.priority,
        isActive: true,
      })
        .select('name nameAm title titleAm signatureUrl')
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

module.exports = { resolveCurrentCertificateSignatories };
