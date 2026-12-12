/** @format */
const mongoose = require('mongoose');
const crypto = require('crypto');
const tenantOwnedPlugin = require('../utils/tenantOwnedPlugin');

// ─────────────────────────────────────────────
// Counter sub-document for auto-incrementing cert number
// ─────────────────────────────────────────────
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});
const Counter = mongoose.model('CertCounter', counterSchema);

// ─────────────────────────────────────────────
// Certificate Schema
// ─────────────────────────────────────────────
const certificateSchema = new mongoose.Schema(
  {
    // Human-readable unique ID: DBU-SS-YYYY-NNNNNN
    certificateNumber: {
      type: String,
      unique: true,
      index: true,
      required: true,
    },

    // Random 12-char code for secondary verification: XXXX-XXXX-XXXX
    verificationCode: {
      type: String,
      required: true,
      index: true,
    },

    // Student info (denormalised so the record is self-contained even if User is deleted)
    studentId: { type: String, required: true, index: true },   // User._id
    studentName: { type: String, required: true, trim: true },
    studentNameAm: { type: String, trim: true },
    studentUsername: { type: String, trim: true },              // dbu + 8 digits
    studentDepartment: { type: String, trim: true },
    studentYear: { type: String, trim: true },
    profileImage: { type: String },                              // URL shown on verify page

    // Club info (denormalised)
    clubId: { type: String, default: null, index: true },      // Club._id
    clubName: { type: String, required: true, trim: true },

    // Role displayed on certificate
    role: { type: String, required: true, trim: true },

    // Bilingual display strings stored for consistent re-render
    roleAm: { type: String, trim: true },
    clubNameAm: { type: String, trim: true },
    signatories: {
      studentUnionPresident: {
        name: { type: String, trim: true },
        nameAm: { type: String, trim: true },
        title: { type: String, trim: true },
        titleAm: { type: String, trim: true },
        signatureUrl: { type: String, trim: true },
      },
      studentServicesDean: {
        name: { type: String, trim: true },
        nameAm: { type: String, trim: true },
        title: { type: String, trim: true },
        titleAm: { type: String, trim: true },
        signatureUrl: { type: String, trim: true },
      },
    },

    // Service period
    issueDate: { type: Date, required: true, default: Date.now },
    joinedAt: { type: Date },
    startDateGC: { type: String },
    endDateGC: { type: String },
    startDateEC: { type: String },
    endDateEC: { type: String },

    // Admin who issued this certificate
    issuedBy: { type: String },          // User._id of the admin
    issuedByName: { type: String },      // Name, for display

    // Status lifecycle
    status: {
      type: String,
      enum: ['VALID', 'REVOKED', 'CANCELLED', 'PENDING'],
      default: 'VALID',
      index: true,
    },

    // Reason stored when revoked
    revokeReason: { type: String, trim: true },
    revokedAt: { type: Date },
    revokedBy: { type: String },
    statusHistory: [{
      fromStatus: { type: String, default: null },
      toStatus: { type: String, required: true },
      changedBy: { type: String, required: true },
      changedAt: { type: Date, required: true },
    }],

    // Version 1 hashes identity fields; version 2 adds bilingual snapshots; version 3
    // also authenticates verification and lifecycle data.
    // The secret is generated and verified only by the backend.
    verificationHash: { type: String, required: true },
    integrityVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

// ─────────────────────────────────────────────
// Static helpers
// ─────────────────────────────────────────────

/**
 * Atomically get the next sequential certificate number for this year.
 * e.g. DBU-SS-2026-000001
 */
certificateSchema.statics.generateCertificateNumber = async function () {
  const year = new Date().getFullYear();
  const counterId = `cert_${year}`;
  const counter = await Counter.findByIdAndUpdate(
    counterId,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  const seq = String(counter.seq).padStart(6, '0');
  return `DBU-SS-${year}-${seq}`;
};

/**
 * Generate a random verification code in XXXX-XXXX-XXXX format.
 */
certificateSchema.statics.generateVerificationCode = function () {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0,O,1,I to avoid confusion
  const rand = (n) =>
    Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${rand(4)}-${rand(4)}-${rand(4)}`;
};

/**
 * Compute HMAC-SHA256 of the certificate's key fields.
 * Uses CERTIFICATE_HMAC_SECRET from env — never sent to the client.
 */
certificateSchema.statics.computeHash = function (
  certNumber,
  studentId,
  clubId,
  role,
  issueDate,
  bilingualData,
  integrityVersion = bilingualData ? 2 : 1
) {
  const secret = process.env.CERTIFICATE_HMAC_SECRET;
  if (!secret) throw new Error('CERTIFICATE_HMAC_SECRET is not set in environment');
  const fields = [certNumber, studentId, clubId, role, new Date(issueDate).toISOString()];
  if (bilingualData) {
    fields.push(JSON.stringify({
      studentName: bilingualData.studentName || '',
      studentNameAm: bilingualData.studentNameAm || '',
      clubName: bilingualData.clubName || '',
      clubNameAm: bilingualData.clubNameAm || '',
      roleAm: bilingualData.roleAm || '',
      startDateGC: bilingualData.startDateGC || '',
      endDateGC: bilingualData.endDateGC || '',
      startDateEC: bilingualData.startDateEC || '',
      endDateEC: bilingualData.endDateEC || '',
      joinedAt: bilingualData.joinedAt ? new Date(bilingualData.joinedAt).toISOString() : '',
      signatories: {
        studentUnionPresident: {
          name: bilingualData.signatories?.studentUnionPresident?.name || '',
          nameAm: bilingualData.signatories?.studentUnionPresident?.nameAm || '',
          title: bilingualData.signatories?.studentUnionPresident?.title || '',
          titleAm: bilingualData.signatories?.studentUnionPresident?.titleAm || '',
          signatureUrl: bilingualData.signatories?.studentUnionPresident?.signatureUrl || '',
        },
        studentServicesDean: {
          name: bilingualData.signatories?.studentServicesDean?.name || '',
          nameAm: bilingualData.signatories?.studentServicesDean?.nameAm || '',
          title: bilingualData.signatories?.studentServicesDean?.title || '',
          titleAm: bilingualData.signatories?.studentServicesDean?.titleAm || '',
          signatureUrl: bilingualData.signatories?.studentServicesDean?.signatureUrl || '',
        },
      },
    }));
    if (integrityVersion >= 3) {
      const statusHistory = Array.isArray(bilingualData.statusHistory)
        ? bilingualData.statusHistory.map((entry) => ({
            fromStatus: entry.fromStatus || '',
            toStatus: entry.toStatus || '',
            changedBy: entry.changedBy || '',
            changedAt: entry.changedAt ? new Date(entry.changedAt).toISOString() : '',
          }))
        : [];
      fields.push(JSON.stringify({
        verificationCode: bilingualData.verificationCode || '',
        status: bilingualData.status || '',
        revokeReason: bilingualData.revokeReason || '',
        revokedAt: bilingualData.revokedAt ? new Date(bilingualData.revokedAt).toISOString() : '',
        revokedBy: bilingualData.revokedBy || '',
        issuedBy: bilingualData.issuedBy || '',
        issuedByName: bilingualData.issuedByName || '',
        studentUsername: bilingualData.studentUsername || '',
        studentDepartment: bilingualData.studentDepartment || '',
        studentYear: bilingualData.studentYear || '',
        statusHistory,
      }));
    }
  }
  const payload = fields.join('|');
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
};

/**
 * Verify the stored hash against the live fields.
 * Returns true if the certificate has not been tampered with.
 */
certificateSchema.methods.verifyIntegrity = function () {
  try {
    const expected = mongoose.model('Certificate').computeHash(
      this.certificateNumber,
      this.studentId,
      this.clubId,
      this.role,
      this.issueDate,
      this.integrityVersion >= 2
        ? {
            studentNameAm: this.studentNameAm,
            studentName: this.studentName,
            clubName: this.clubName,
            clubNameAm: this.clubNameAm,
            roleAm: this.roleAm,
            startDateGC: this.startDateGC,
            endDateGC: this.endDateGC,
            startDateEC: this.startDateEC,
            endDateEC: this.endDateEC,
            joinedAt: this.joinedAt,
            signatories: this.signatories?.toObject ? this.signatories.toObject() : this.signatories,
            verificationCode: this.verificationCode,
            status: this.status,
            revokeReason: this.revokeReason,
            revokedAt: this.revokedAt,
            revokedBy: this.revokedBy,
            issuedBy: this.issuedBy,
            issuedByName: this.issuedByName,
            studentUsername: this.studentUsername,
            studentDepartment: this.studentDepartment,
            studentYear: this.studentYear,
            statusHistory: this.statusHistory?.map((entry) =>
              entry.toObject ? entry.toObject() : entry
            ),
          }
        : undefined,
      this.integrityVersion
    );
    return expected === this.verificationHash;
  } catch {
    return false;
  }
};

certificateSchema.plugin(tenantOwnedPlugin);
certificateSchema.index({ institutionId: 1, studentId: 1, clubId: 1, role: 1, status: 1 });

module.exports = mongoose.model('Certificate', certificateSchema);
