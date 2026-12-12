const { seedDBUInstitution } = require('../utils/seedDBUInstitution');

module.exports = {
  name: '004_institution_identity_foundation',
  description: 'Creates the initial DBU institution identity record',
  async up() {
    const institution = await seedDBUInstitution();
    return { institutionId: institution._id, institutionCode: institution.code };
  },
};
