const mongoose = require('mongoose');
const { getTenantContext } = require('./tenantContext');

const TENANT_QUERY_OPERATIONS = [
  'find',
  'findOne',
  'count',
  'countDocuments',
  'distinct',
  'updateOne',
  'updateMany',
  'replaceOne',
  'deleteOne',
  'deleteMany',
  'findOneAndUpdate',
  'findOneAndReplace',
  'findOneAndDelete',
];

const getTenantId = () => {
  const context = getTenantContext();
  if (!context || context.platformAdmin) return null;
  if (!context.institutionId) {
    throw new Error('Authenticated request has no verified institution context');
  }
  return {
    id: context.institutionId,
    legacyFallback: context.legacyFallback === true,
  };
};

const scopeUpdate = (query, institutionId) => {
  const update = query.getUpdate();
  if (Array.isArray(update)) {
    throw new Error('Pipeline updates are not supported for tenant-owned records');
  }
  if (!update) return;

  if (query.op === 'replaceOne' || query.op === 'findOneAndReplace') {
    throw new Error('Replacement writes are not supported for tenant-owned records');
  }

  const normalizedUpdate = update.$set || update.$setOnInsert ? update : { $set: update };
  for (const operator of Object.keys(normalizedUpdate)) {
    if (normalizedUpdate[operator] && typeof normalizedUpdate[operator] === 'object') {
      delete normalizedUpdate[operator].institutionId;
    }
  }
  if (query.getOptions().upsert) {
    normalizedUpdate.$setOnInsert = normalizedUpdate.$setOnInsert || {};
    normalizedUpdate.$setOnInsert.institutionId = institutionId;
  }
  query.setUpdate(normalizedUpdate);
};

const tenantOwnedPlugin = (schema) => {
  if (!schema.path('institutionId')) {
    schema.add({
      institutionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Institution',
        index: true,
      },
    });
  }

  schema.pre('save', function enforceTenantOnSave() {
    const context = getTenantContext();
    if (context && context.platformAdmin) {
      if (this.isNew && !this.institutionId) {
        throw new Error('Platform administrators must set an institution for new tenant-owned records');
      }
      return;
    }
    const tenant = getTenantId();
    if (!tenant) return;

    if (this.institutionId && !this.institutionId.equals(tenant.id)) {
      throw new Error('Cannot write a tenant-owned record for another institution');
    }
    if (this.isNew) this.institutionId = tenant.id;
  });

  schema.pre('save', async function validateTenantReferences() {
    const tenant = getTenantContext();
    if (!tenant) return;
    const institutionId = tenant.platformAdmin ? this.institutionId : tenant.institutionId;
    if (!institutionId) return;

    const validations = [];
    schema.eachPath((path, schemaType) => {
      const referencedModel = schemaType.options && schemaType.options.ref;
      if (typeof referencedModel !== 'string' || path === 'institutionId') return;

      const value = this.get(path);
      const values = Array.isArray(value) ? value : [value];
      const ids = values
        .filter(Boolean)
        .map((item) => item && item._id ? item._id : item)
        .map((item) => String(item));
      const uniqueIds = [...new Set(ids)];
      if (uniqueIds.length) {
        const ReferencedModel = mongoose.model(referencedModel);
        if (!ReferencedModel.schema.path('institutionId')) return;
        const referenceFilter = { _id: { $in: uniqueIds } };
        if (tenant.platformAdmin) referenceFilter.institutionId = institutionId;
        validations.push(
          ReferencedModel.find(referenceFilter)
            .select('_id institutionId')
            .lean()
            .then((records) => {
              if (records.length !== uniqueIds.length) {
                throw new Error(`Cannot reference a record outside the active institution: ${path}`);
              }
            })
        );
      }
    });

    await Promise.all(validations);
  });

  schema.pre('insertMany', function enforceTenantOnInsertMany(next, documents) {
    try {
      const context = getTenantContext();
      const tenant = getTenantId();
      if (context && context.platformAdmin) {
        if (documents.some((document) => !document.institutionId)) {
          throw new Error('Platform administrators must set an institution for tenant-owned records');
        }
      }
      if (tenant) {
        documents.forEach((document) => {
          if (document.institutionId && String(document.institutionId) !== String(tenant.id)) {
            throw new Error('Cannot insert a tenant-owned record for another institution');
          }
          document.institutionId = tenant.id;
        });
      }
      next();
    } catch (error) {
      next(error);
    }
  });

  schema.pre(TENANT_QUERY_OPERATIONS, function enforceTenantQuery() {
    const tenant = getTenantId();
    if (!tenant) return;

    const tenantFilter = tenant.legacyFallback
      ? { $or: [{ institutionId: tenant.id }, { institutionId: { $in: [null] } }] }
      : { institutionId: tenant.id };
    this.setQuery({ $and: [this.getQuery(), tenantFilter] });
    if (['updateOne', 'updateMany', 'replaceOne', 'findOneAndUpdate', 'findOneAndReplace'].includes(this.op)) {
      scopeUpdate(this, tenant.id);
    }
  });

  schema.pre('aggregate', function enforceTenantAggregate() {
    const tenant = getTenantId();
    if (!tenant) return;

    const pipeline = this.pipeline();
    const match = {
      $match: tenant.legacyFallback
        ? { $or: [{ institutionId: tenant.id }, { institutionId: { $in: [null] } }] }
        : { institutionId: tenant.id },
    };
    const firstStage = pipeline[0] || {};
    const mustRemainFirst = ['$geoNear', '$search', '$searchMeta', '$vectorSearch', '$documents'].some(
      (stage) => Object.prototype.hasOwnProperty.call(firstStage, stage)
    );
    pipeline.splice(mustRemainFirst ? 1 : 0, 0, match);
  });
};

module.exports = tenantOwnedPlugin;
