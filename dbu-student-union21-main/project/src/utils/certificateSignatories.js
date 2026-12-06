const AMHARIC_TEXT = /[\u1200-\u137F]/;
const LATIN_TEXT = /[A-Za-z]/;

const POSITIONS = [
  {
    key: "president",
    label: "Student Union President",
    pageGroup: "student_union",
    officialTitle: "Student Union President",
  },
  {
    key: "studentDean",
    label: "Student Services Dean",
    pageGroup: "student_services",
    officialTitle: "Dean of Student Affairs",
  },
];

const hasAmharicOnlyText = (value) =>
  AMHARIC_TEXT.test(String(value || "")) && !LATIN_TEXT.test(String(value || ""));

function resolvePosition(position, records, missing) {
  const activePositionRecords = (Array.isArray(records) ? records : []).filter(
    (record) =>
      record?.isActive !== false &&
      record?.pageGroup === position.pageGroup &&
      String(record?.title || "").trim().toLocaleLowerCase() ===
        position.officialTitle.toLocaleLowerCase()
  );

  if (activePositionRecords.length === 0) {
    missing.push(
      `No active ${position.label} record with the exact official title "${position.officialTitle}" is configured in pageGroup=${position.pageGroup}.`
    );
    return null;
  }
  if (activePositionRecords.length > 1) {
    missing.push(
      `Multiple active ${position.label} records have the exact official title "${position.officialTitle}"; deactivate duplicates so exactly one remains.`
    );
    return null;
  }

  const record = activePositionRecords[0];
  const priorityConflicts = (Array.isArray(records) ? records : []).filter(
    (candidate) =>
      candidate?.isActive !== false &&
      Number(candidate?.priority) === 1 &&
      String(candidate?._id || candidate?.id || "") !==
        String(record?._id || record?.id || "")
  );
  if (priorityConflicts.length > 0) {
    missing.push(
      `The ${position.pageGroup} priority=1 position is also claimed by another active record; resolve the position conflict before issuing certificates.`
    );
    return null;
  }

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
