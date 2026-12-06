const AMHARIC_TEXT = /[\u1200-\u137F]/;
const LATIN_TEXT = /[A-Za-z]/;

const POSITIONS = [
  {
    key: "president",
    label: "Student Union President",
    pageGroup: "student_union",
  },
  {
    key: "studentDean",
    label: "Student Services Dean",
    pageGroup: "student_services",
  },
];

const hasAmharicOnlyText = (value) =>
  AMHARIC_TEXT.test(String(value || "")) && !LATIN_TEXT.test(String(value || ""));

function resolvePosition(position, records, missing) {
  const activePositionRecords = (Array.isArray(records) ? records : []).filter(
    (record) =>
      record?.isActive !== false &&
      record?.pageGroup === position.pageGroup &&
      Number(record?.priority) === 1
  );

  if (activePositionRecords.length === 0) {
    missing.push(
      `No active ${position.label} record is configured (pageGroup=${position.pageGroup}, priority=1).`
    );
    return null;
  }
  if (activePositionRecords.length > 1) {
    missing.push(
      `Multiple active ${position.label} records match pageGroup=${position.pageGroup}, priority=1; deactivate former or duplicate records so exactly one remains.`
    );
    return null;
  }

  const record = activePositionRecords[0];
  const signer = {
    name: String(record.name || "").trim(),
    nameAm: String(record.nameAm || "").trim(),
    title: String(record.title || "").trim(),
    titleAm: String(record.titleAm || "").trim(),
    signatureUrl: String(record.signatureUrl || "").trim(),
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
}

export function resolveCertificateSignatories(unionRecords, servicesRecords) {
  const missing = [];
  const signatories = {};

  POSITIONS.forEach((position) => {
    const records = position.pageGroup === "student_union" ? unionRecords : servicesRecords;
    signatories[position.key] = resolvePosition(position, records, missing);
  });

  return {
    signatories: missing.length ? null : signatories,
    missing,
  };
}
