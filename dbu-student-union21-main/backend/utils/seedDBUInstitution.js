const Institution = require('../models/Institution');

const DBU_CODE = 'DBU';
const DBU_SLUG = 'debre-berhan-university';

const findExistingDBUInstitution = async () => {
  const [byCode, bySlug] = await Promise.all([
    Institution.findOne({ code: DBU_CODE }),
    Institution.findOne({ slug: DBU_SLUG }),
  ]);

  if (byCode && bySlug && !byCode._id.equals(bySlug._id)) {
    throw new Error('DBU institution code and slug belong to different institution records');
  }

  if (byCode) return byCode;
  if (bySlug) {
    if (bySlug.code !== DBU_CODE) {
      throw new Error(`Institution slug "${DBU_SLUG}" is already assigned to another code`);
    }
    return bySlug;
  }

  return null;
};

const seedDBUInstitution = async () => {
  const existing = await findExistingDBUInstitution();
  if (existing) return existing;

  try {
    return await Institution.create({
      code: DBU_CODE,
      slug: DBU_SLUG,
      officialName: 'Debre Berhan University',
      institutionType: 'university',
      isActive: true,
      branding: {},
      studentIdPolicy: {
        format: 'regex',
        pattern: '^dbu\\d{6,8}$',
        minLength: 9,
        maxLength: 11,
        caseSensitive: false,
      },
    });
  } catch (error) {
    if (error.code !== 11000) throw error;

    const institution = await findExistingDBUInstitution();
    if (institution) return institution;
    throw error;
  }
};

module.exports = { seedDBUInstitution };
