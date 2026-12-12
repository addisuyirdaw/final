const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const tenantOwnedPlugin = require('../utils/tenantOwnedPlugin');
const { runWithTenantContext } = require('../utils/tenantContext');

describe('tenant-owned model middleware', () => {
  let mongod;
  let TenantProbe;
  let TenantReferenceProbe;
  let dbuInstitutionId;
  let otherInstitutionId;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    const schema = new mongoose.Schema({ name: String });
    schema.plugin(tenantOwnedPlugin);
    TenantProbe = mongoose.models.TenantIsolationProbe ||
      mongoose.model('TenantIsolationProbe', schema);
    const referenceSchema = new mongoose.Schema({
      targetId: { type: mongoose.Schema.Types.ObjectId, ref: 'TenantIsolationProbe' },
    });
    referenceSchema.plugin(tenantOwnedPlugin);
    TenantReferenceProbe = mongoose.models.TenantReferenceIsolationProbe ||
      mongoose.model('TenantReferenceIsolationProbe', referenceSchema);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await TenantProbe.deleteMany({});
    await TenantReferenceProbe.deleteMany({});
    dbuInstitutionId = new mongoose.Types.ObjectId();
    otherInstitutionId = new mongoose.Types.ObjectId();
  });

  const withTenant = (institutionId, callback, legacyFallback = false) =>
    runWithTenantContext({ institutionId, legacyFallback }, callback);

  it('scopes reads and writes to the authenticated institution', async () => {
    const dbuRecord = await withTenant(dbuInstitutionId, () =>
      new TenantProbe({ name: 'DBU record' }).save()
    );
    const otherRecord = await withTenant(otherInstitutionId, () =>
      new TenantProbe({ name: 'Other institution record' }).save()
    );

    await withTenant(dbuInstitutionId, async () => {
      expect(await TenantProbe.countDocuments({})).toBe(1);
      expect(await TenantProbe.findById(otherRecord._id)).toBeNull();
      await TenantProbe.updateOne(
        { _id: dbuRecord._id },
        { $set: { name: 'Updated', institutionId: otherInstitutionId } }
      );
    });

    const updated = await withTenant(dbuInstitutionId, () => TenantProbe.findById(dbuRecord._id));
    const untouched = await withTenant(otherInstitutionId, () => TenantProbe.findById(otherRecord._id));
    expect(updated.name).toBe('Updated');
    expect(updated.institutionId.toString()).toBe(dbuInstitutionId.toString());
    expect(untouched.name).toBe('Other institution record');
  });

  it('keeps unclassified legacy records visible only in the DBU compatibility context', async () => {
    const legacy = await new TenantProbe({ name: 'Unclassified legacy record' }).save();

    const legacyVisible = await withTenant(dbuInstitutionId, async () =>
      await TenantProbe.findById(legacy._id),
      true
    );
    const otherTenantVisible = await withTenant(otherInstitutionId, async () =>
      await TenantProbe.findById(legacy._id)
    );

    expect(legacyVisible).not.toBeNull();
    expect(otherTenantVisible).toBeNull();
  });

  it('rejects references to records owned by another institution', async () => {
    const foreignRecord = await withTenant(otherInstitutionId, () =>
      new TenantProbe({ name: 'Foreign target' }).save()
    );

    await expect(
      withTenant(dbuInstitutionId, () =>
        new TenantReferenceProbe({ targetId: foreignRecord._id }).save()
      )
    ).rejects.toThrow(/outside the active institution/i);
  });
});
