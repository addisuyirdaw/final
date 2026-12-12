const mongoose = require('mongoose');

module.exports = {
  name: '005_club_bilingual_names',
  description: 'Adds an explicit empty Amharic-name field without changing existing club names',
  async up() {
    const clubs = mongoose.connection.collection('clubs');
    const result = await clubs.updateMany(
      { nameAm: { $exists: false } },
      { $set: { nameAm: '' } }
    );
    const clubsNeedingManualAmharicName = await clubs.countDocuments({
      $or: [{ nameAm: { $exists: false } }, { nameAm: null }, { nameAm: '' }],
    });

    return {
      initializedEmptyAmharicNames: result.modifiedCount || result.nModified || 0,
      clubsNeedingManualAmharicName,
      officialNamesInferred: 0,
    };
  },
};
