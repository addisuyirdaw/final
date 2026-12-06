import test from "node:test";
import assert from "node:assert/strict";
import { resolveCertificateSignatories } from "../src/utils/certificateSignatories.js";

const president = {
  _id: "president",
  name: "Test President",
  nameAm: "የሙከራ ፕሬዝዳንት",
  title: "Student Union President",
  titleAm: "የተማሪ ሕብረት ፕሬዝዳንት",
  pageGroup: "student_union",
  priority: 4,
  isActive: true,
  signatureUrl: "/signatures/president",
};

const dean = {
  _id: "dean",
  name: "Test Dean",
  nameAm: "የሙከራ ዲን",
  title: "Dean of Student Affairs",
  titleAm: "የተማሪዎች ጉዳይ ዲን",
  pageGroup: "student_services",
  priority: 10,
  isActive: true,
  signatureUrl: "/signatures/dean",
};

test("resolves canonical officials regardless of priority values", () => {
  const { signatories, missing } = resolveCertificateSignatories(
    [president, { _id: "other", priority: 1, isActive: true }],
    [dean, { _id: "other-dean", priority: 1, isActive: true }]
  );

  assert.deepEqual(missing, []);
  assert.equal(signatories.president.name, president.name);
  assert.equal(signatories.studentDean.name, dean.name);
});

test("still rejects missing or duplicate active canonical officials", () => {
  const missing = resolveCertificateSignatories([], [dean]);
  assert.equal(missing.signatories, null);
  assert.match(missing.missing.join(" "), /No active Student Union President/);

  const duplicate = resolveCertificateSignatories(
    [president, { ...president, _id: "president-duplicate" }],
    [dean]
  );
  assert.equal(duplicate.signatories, null);
  assert.match(duplicate.missing.join(" "), /Multiple active Student Union President/);
});
