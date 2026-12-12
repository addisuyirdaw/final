const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const Institution = require('../models/Institution');
const Club = require('../models/Club');
const { seedDBUInstitution } = require('../utils/seedDBUInstitution');
const dbuInstitutionMigration = require('../migrations/004_institution_identity_foundation');
const bilingualClubNamesMigration = require('../migrations/005_club_bilingual_names');
const { REGISTERED_MIGRATIONS } = require('../utils/migrationRunner');

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Institution.init();
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  if (mongod) await mongod.stop();
});

beforeEach(async () => {
  await Institution.deleteMany({});
  await Club.deleteMany({});
});

describe('Institution identity foundation', () => {
  it('normalizes identity fields and stores configurable settings with timestamps', async () => {
    const institution = await Institution.create({
      code: ' dbu ',
      slug: ' Debre-Berhan-University ',
      officialName: ' Debre Berhan University ',
      institutionType: 'university',
      branding: { primaryColor: '#123abc' },
      studentIdPolicy: {
        format: 'regex',
        pattern: '^dbu\\d{6,8}$',
        minLength: 9,
        maxLength: 11,
      },
    });

    expect(institution.code).toBe('DBU');
    expect(institution.slug).toBe('debre-berhan-university');
    expect(institution.officialName).toBe('Debre Berhan University');
    expect(institution.isActive).toBe(true);
    expect(institution.branding.primaryColor).toBe('#123abc');
    expect(institution.studentIdPolicy.pattern).toBe('^dbu\\d{6,8}$');
    expect(institution.createdAt).toBeInstanceOf(Date);
    expect(institution.updatedAt).toBeInstanceOf(Date);
  });

  it('prevents duplicate institution codes and slugs', async () => {
    const identity = {
      code: 'DBU',
      slug: 'debre-berhan-university',
      officialName: 'Debre Berhan University',
      institutionType: 'university',
      studentIdPolicy: { format: 'regex', pattern: '^[a-z0-9]+$' },
    };
    await Institution.create(identity);

    await expect(
      Institution.create({ ...identity, slug: 'another-dbu-slug' })
    ).rejects.toMatchObject({ code: 11000 });

    await expect(
      Institution.create({ ...identity, code: 'DBU2' })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it('reuses an existing DBU institution without overwriting its settings', async () => {
    const existing = await Institution.create({
      code: 'DBU',
      slug: 'dbu-custom-slug',
      officialName: 'Debre Berhan University',
      institutionType: 'university',
      isActive: false,
      branding: { primaryColor: '#123abc' },
      studentIdPolicy: { format: 'regex', pattern: '^dbu\\d{6,8}$' },
    });

    const seeded = await seedDBUInstitution();

    expect(seeded._id.equals(existing._id)).toBe(true);
    expect(seeded.isActive).toBe(false);
    expect(seeded.branding.primaryColor).toBe('#123abc');
    expect(await Institution.countDocuments({})).toBe(1);
  });

  it('keeps the DBU bootstrap migration idempotent across repeated runs', async () => {
    const first = await dbuInstitutionMigration.up();
    const second = await dbuInstitutionMigration.up();

    expect(first.institutionId.equals(second.institutionId)).toBe(true);
    expect(second.institutionCode).toBe('DBU');
    expect(await Institution.countDocuments({ code: 'DBU' })).toBe(1);
  });

  it('adds only an empty Amharic field for legacy clubs and preserves every existing name', async () => {
    const legacyEnglishName = 'Legacy Club (existing bilingual label)';
    const configuredAmharicName = 'የተዋቀረ ክለብ';
    await Club.collection.insertMany([
      {
        _id: new mongoose.Types.ObjectId(),
        name: legacyEnglishName,
        description: 'Legacy club record',
      },
      {
        _id: new mongoose.Types.ObjectId(),
        name: 'Already Configured Club',
        nameAm: configuredAmharicName,
        description: 'Configured club record',
      },
    ]);

    const firstRun = await bilingualClubNamesMigration.up();
    const secondRun = await bilingualClubNamesMigration.up();
    const clubs = await Club.collection.find({}).sort({ name: 1 }).toArray();
    const legacyClub = clubs.find((club) => club.name === legacyEnglishName);
    const configuredClub = clubs.find((club) => club.name === 'Already Configured Club');

    expect(firstRun.initializedEmptyAmharicNames).toBe(1);
    expect(firstRun.clubsNeedingManualAmharicName).toBe(1);
    expect(firstRun.officialNamesInferred).toBe(0);
    expect(secondRun.initializedEmptyAmharicNames).toBe(0);
    expect(legacyClub.name).toBe(legacyEnglishName);
    expect(legacyClub.nameAm).toBe('');
    expect(configuredClub.name).toBe('Already Configured Club');
    expect(configuredClub.nameAm).toBe(configuredAmharicName);
    expect(REGISTERED_MIGRATIONS.at(-1).name).toBe('005_club_bilingual_names');
  });
});
