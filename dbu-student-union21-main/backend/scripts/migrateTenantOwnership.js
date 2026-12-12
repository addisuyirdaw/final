require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Institution = require('../models/Institution');

const tenantModels = {
  User: require('../models/User'),
  Club: require('../models/Club'),
  ClubProposal: require('../models/ClubProposal'),
  Attendance: require('../models/Attendance'),
  AttendanceSession: require('../models/AttendanceSession'),
  Certificate: require('../models/Certificate'),
  ActivityReport: require('../models/ActivityReport'),
  Department: require('../models/Department'),
  Staff: require('../models/Staff'),
  ClubRenewal: require('../models/ClubRenewal'),
  LeadershipHandover: require('../models/LeadershipHandover'),
  Project: require('../models/Project'),
  Task: require('../models/Task'),
  Resource: require('../models/Resource'),
  Reservation: require('../models/Reservation'),
  Message: require('../models/Message'),
  ClubAnnouncement: require('../models/ClubAnnouncement'),
  Transaction: require('../models/Transaction'),
  MicroGrant: require('../models/MicroGrant'),
  Complaint: require('../models/Complaint'),
  Election: require('../models/Election'),
  Proposal: require('../models/Proposal'),
  Post: require('../models/Post'),
  Contact: require('../models/Contact'),
  Conversation: require('../models/Conversation'),
  Feedback: require('../models/Feedback'),
  TranscriptRecord: require('../models/TranscriptRecord'),
  Carousel: require('../models/Carousel'),
  Leadership: require('../models/Leadership'),
  Template: require('../models/Template'),
  ProposalConfig: require('../models/ProposalConfig'),
  SystemConfig: require('../models/SystemConfig'),
  OrganizationUnit: require('../models/OrganizationUnit'),
};

const parseArgs = () => {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const indexes = args.includes('--indexes');
  const manifestIndex = args.indexOf('--manifest');
  return {
    apply,
    indexes,
    manifestPath: manifestIndex >= 0 ? args[manifestIndex + 1] : null,
  };
};

const readManifest = (manifestPath) => {
  if (!manifestPath) throw new Error('--manifest is required with --apply');
  const resolvedPath = path.resolve(manifestPath);
  const manifest = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
  if (!Array.isArray(manifest)) throw new Error('Ownership manifest must be a JSON array');

  const seen = new Set();
  for (const entry of manifest) {
    if (
      !entry ||
      typeof entry.model !== 'string' ||
      typeof entry.id !== 'string' ||
      typeof entry.institutionCode !== 'string' ||
      !tenantModels[entry.model]
    ) {
      throw new Error('Each manifest entry must contain a supported model, id, and institutionCode');
    }
    const key = `${entry.model}:${entry.id}`;
    if (seen.has(key)) throw new Error(`Duplicate ownership manifest entry: ${key}`);
    seen.add(key);
  }
  return manifest;
};

const getUnresolvedCounts = async () => {
  const counts = {};
  for (const [name, Model] of Object.entries(tenantModels)) {
    counts[name] = await Model.countDocuments({
      institutionId: { $in: [null] },
    });
  }
  return counts;
};

const indexChanges = [
  {
    model: 'User',
    keys: { institutionId: 1, username: 1 },
    options: { unique: true },
    legacyKeys: { username: 1 },
  },
  {
    model: 'User',
    keys: { institutionId: 1, email: 1 },
    options: { unique: true, partialFilterExpression: { email: { $type: 'string' } } },
    legacyKeys: { email: 1 },
    duplicateFilter: { email: { $type: 'string' } },
  },
  {
    model: 'Attendance',
    keys: { institutionId: 1, studentId: 1, sessionToken: 1 },
    options: { unique: true, partialFilterExpression: { sessionToken: { $type: 'string' } } },
    legacyKeys: { studentId: 1, sessionToken: 1 },
    duplicateFilter: { sessionToken: { $type: 'string' } },
  },
];

const sameKeys = (left, right) =>
  JSON.stringify(Object.entries(left)) === JSON.stringify(Object.entries(right));

const getIndexPlan = async () => {
  const unresolvedByModel = await getUnresolvedCounts();
  const unresolvedTotal = Object.values(unresolvedByModel).reduce((sum, count) => sum + count, 0);
  const plan = [];
  for (const change of indexChanges) {
    const Model = tenantModels[change.model];
    const groupKeys = Object.keys(change.keys).reduce((acc, key) => {
      acc[key] = `$${key}`;
      return acc;
    }, {});
    const duplicatePipeline = [];
    if (change.duplicateFilter) duplicatePipeline.push({ $match: change.duplicateFilter });
    duplicatePipeline.push(
      { $group: { _id: groupKeys, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $limit: 5 },
    );
    const duplicates = await Model.aggregate(duplicatePipeline);
    const indexes = await Model.collection.indexes();
    const obsolete = indexes
      .filter((index) => index.unique && sameKeys(index.key, change.legacyKeys))
      .map((index) => index.name);
    plan.push({
      model: change.model,
      newKeys: change.keys,
      duplicateGroups: duplicates.length,
      obsoleteUniqueIndexes: obsolete,
    });
  }
  return { unresolvedByModel, unresolvedTotal, plan };
};

const applyIndexChanges = async ({ unresolvedTotal, plan }) => {
  if (unresolvedTotal !== 0) {
    throw new Error('All operational records must have reviewed ownership before changing unique indexes');
  }
  if (plan.some((item) => item.duplicateGroups > 0)) {
    throw new Error('Scoped unique indexes have duplicate values; resolve them before applying');
  }

  for (const change of indexChanges) {
    await tenantModels[change.model].collection.createIndex(change.keys, change.options);
  }
  for (const item of plan) {
    for (const name of item.obsoleteUniqueIndexes) {
      await tenantModels[item.model].collection.dropIndex(name);
    }
  }
};

const main = async () => {
  const { apply, indexes, manifestPath } = parseArgs();
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Tenant ownership tooling is disabled in production');
  }
  if (!process.env.TENANT_BACKFILL_MONGODB_URI) {
    throw new Error('Set TENANT_BACKFILL_MONGODB_URI to an isolated non-production database');
  }
  if (apply && process.env.TENANT_BACKFILL_CONFIRM !== 'apply-reviewed-manifest') {
    throw new Error('Apply requires TENANT_BACKFILL_CONFIRM=apply-reviewed-manifest');
  }

  await mongoose.connect(process.env.TENANT_BACKFILL_MONGODB_URI);
  try {
    if (indexes) {
      const report = await getIndexPlan();
      if (apply) await applyIndexChanges(report);
      console.log(JSON.stringify({
        mode: apply ? 'apply-indexes' : 'report-indexes',
        unresolvedTotal: report.unresolvedTotal,
        unresolvedByModel: report.unresolvedByModel,
        indexes: report.plan,
      }, null, 2));
    } else if (apply) {
      const manifest = readManifest(manifestPath);
      for (const entry of manifest) {
        const Model = tenantModels[entry.model];
        const institution = await Institution.findOne({ code: entry.institutionCode });
        if (!institution) throw new Error(`Unknown institution code in manifest: ${entry.institutionCode}`);

        const record = await Model.findById(entry.id).select('institutionId');
        if (!record) throw new Error(`Manifest record does not exist: ${entry.model}:${entry.id}`);
        if (record.institutionId) {
          if (!record.institutionId.equals(institution._id)) {
            throw new Error(`Ownership conflict for ${entry.model}:${entry.id}`);
          }
          continue;
        }

        const result = await Model.updateOne(
          { _id: record._id, institutionId: { $in: [null] } },
          { $set: { institutionId: institution._id } }
        );
        if (result.modifiedCount !== 1) {
          throw new Error(`Ownership changed while applying ${entry.model}:${entry.id}`);
        }
      }
    }

    console.log(JSON.stringify({
      mode: apply ? 'apply-manifest' : 'report',
      unresolvedByModel: await getUnresolvedCounts(),
    }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
