#!/usr/bin/env node
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Staff = require('../models/Staff');
const {
  CERTIFICATE_SIGNATORY_POSITIONS,
} = require('../services/certificateSignatories');

const DEFAULT_ENV_PATH = path.join(__dirname, '../.env');

function loadMongodbUri({ envPath = DEFAULT_ENV_PATH } = {}) {
  const envResult = dotenv.config({ path: envPath });
  const uri = String(process.env.MONGODB_URI || '').trim();
  if (uri) return uri;

  if (envResult.error?.code === 'ENOENT') {
    throw new Error(
      `Backend .env file is missing at ${envPath}. Create it using your approved local database configuration and set MONGODB_URI, or set MONGODB_URI in your shell. Do not use the example URI unless you have confirmed it is the intended database. No database was selected.`
    );
  }
  if (envResult.error) {
    throw new Error(
      `Could not read the backend .env file at ${envPath}. Check its location and permissions. No database was selected.`
    );
  }

  throw new Error(
    `MONGODB_URI is not configured in the backend .env file or process environment. Set it to the database authorized for this operation. No database was selected.`
  );
}

const normalizeTitle = (title) => String(title || '').trim().toLocaleLowerCase();

async function configureCertificateSignatoryPriorities({
  apply = false,
  StaffModel = Staff,
  session,
} = {}) {
  const plan = [];
  const errors = [];

  for (const position of CERTIFICATE_SIGNATORY_POSITIONS) {
    let activeRecordsQuery = StaffModel.find({
      pageGroup: position.pageGroup,
      isActive: true,
    })
      .select('_id title priority');
    if (session) activeRecordsQuery = activeRecordsQuery.session(session);
    const activeRecords = await activeRecordsQuery.lean();
    const titleMatches = activeRecords.filter(
      (record) =>
        normalizeTitle(record.title) ===
        normalizeTitle(position.officialTitle)
    );

    if (titleMatches.length === 0) {
      errors.push(
        `No active ${position.label} record with exact title "${position.officialTitle}" exists in pageGroup=${position.pageGroup}.`
      );
      continue;
    }
    if (titleMatches.length > 1) {
      errors.push(
        `Multiple active ${position.label} records have exact title "${position.officialTitle}"; deactivate duplicates before configuration.`
      );
      continue;
    }

    const candidate = titleMatches[0];
    const priorityConflicts = activeRecords.filter(
      (record) =>
        Number(record.priority) === position.priority &&
        String(record._id) !== String(candidate._id)
    );
    if (priorityConflicts.length > 0) {
      errors.push(
        `Cannot configure ${position.label}: another active record already claims pageGroup=${position.pageGroup}, priority=${position.priority}. Resolve the conflict first.`
      );
      continue;
    }

    plan.push({ position, candidate });
  }

  if (errors.length > 0) {
    throw new Error(errors.join('\n'));
  }

  const changes = plan
    .filter(({ position, candidate }) => candidate.priority !== position.priority)
    .map(({ position, candidate }) => ({
      position: position.label,
      pageGroup: position.pageGroup,
      officialTitle: position.officialTitle,
      fromPriority: candidate.priority ?? null,
      toPriority: position.priority,
      candidate,
    }));

  if (!apply) {
    return { applied: false, changes };
  }

  for (const change of changes) {
    const priorityFilter =
      change.candidate.priority === undefined
        ? { $exists: false }
        : change.candidate.priority;
    const result = await StaffModel.updateOne(
      {
        _id: change.candidate._id,
        pageGroup: change.pageGroup,
        title: change.candidate.title,
        isActive: true,
        priority: priorityFilter,
      },
      { $set: { priority: change.toPriority } },
      session ? { session } : {}
    );
    if (result.modifiedCount !== 1) {
      throw new Error(
        `Configuration stopped: ${change.position} changed after review. Re-run the dry-run and inspect the records; no automatic retry was made.`
      );
    }
  }

  return { applied: true, changes };
}

async function main() {
  const apply = process.argv.includes('--apply');
  const uri = loadMongodbUri();

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });

  try {
    let result;
    if (apply) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          result = await configureCertificateSignatoryPriorities({
            apply: true,
            session,
          });
        });
      } finally {
        await session.endSession();
      }
    } else {
      result = await configureCertificateSignatoryPriorities();
    }

    console.log(
      apply
        ? 'Certificate signatory priorities configured.'
        : 'Dry run only. No Staff records were changed.'
    );
    console.table(
      result.changes.map(({ candidate, ...change }) => change)
    );
    if (!apply && result.changes.length > 0) {
      console.log('Review the exact matches, then rerun with --apply to write.');
    }
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    if (mongoose.connection.readyState !== 0) {
      mongoose.disconnect().finally(() => process.exit(1));
    } else {
      process.exitCode = 1;
    }
  });
}

module.exports = {
  configureCertificateSignatoryPriorities,
  loadMongodbUri,
};
