const express = require('express');
const Institution = require('../models/Institution');
const OrganizationUnit = require('../models/OrganizationUnit');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

router.get('/public', async (_req, res) => {
  try {
    const institutions = await Institution.find({ isActive: true })
      .select('code slug officialName institutionType branding studentIdPolicy registrationFields')
      .sort({ officialName: 1 })
      .lean();

    res.json({
      success: true,
      institutions: institutions.map((institution) => ({
        ...institution,
        id: institution._id,
        _id: undefined,
      })),
    });
  } catch (error) {
    console.error('Public institution directory error:', error);
    res.status(500).json({ success: false, message: 'Unable to load institutions' });
  }
});

router.get('/public/:code/organization-units', async (req, res) => {
  try {
    const institution = await Institution.findOne({
      code: req.params.code.toUpperCase(),
      isActive: true,
    }).select('_id');
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found' });
    }

    const filter = { institutionId: institution._id, isActive: true };
    if (req.query.type) filter.type = req.query.type;
    const units = await OrganizationUnit.find(filter)
      .select('parentId type code name')
      .sort({ name: 1 })
      .lean();
    res.json({ success: true, organizationUnits: units });
  } catch (error) {
    console.error('Public organization directory error:', error);
    res.status(500).json({ success: false, message: 'Unable to load academic units' });
  }
});

router.get('/current', protect, adminOnly, async (req, res) => {
  if (!req.institution) {
    return res.status(403).json({ success: false, message: 'A scoped institution administrator is required' });
  }
  res.json({ success: true, institution: req.institution });
});

router.patch('/current/settings', protect, adminOnly, async (req, res) => {
  if (!req.institution) {
    return res.status(403).json({ success: false, message: 'A scoped institution administrator is required' });
  }
  try {
    const update = {};
    for (const field of ['branding', 'studentIdPolicy', 'registrationFields']) {
      if (req.body[field] !== undefined) update[field] = req.body[field];
    }
    const institution = await Institution.findOneAndUpdate(
      { _id: req.institution._id, isActive: true },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found' });
    }
    res.json({ success: true, institution });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Institution settings update error:', error);
    res.status(500).json({ success: false, message: 'Unable to update institution settings' });
  }
});

router.get('/current/organization-units', protect, adminOnly, async (req, res) => {
  if (!req.institution) {
    return res.status(403).json({ success: false, message: 'A scoped institution administrator is required' });
  }
  const units = await OrganizationUnit.find({ institutionId: req.institution._id })
    .sort({ type: 1, name: 1 })
    .lean();
  res.json({ success: true, organizationUnits: units });
});

router.post('/current/organization-units', protect, adminOnly, async (req, res) => {
  if (!req.institution) {
    return res.status(403).json({ success: false, message: 'A scoped institution administrator is required' });
  }
  try {
    const { parentId = null, type, code, name } = req.body;
    if (parentId) {
      const parent = await OrganizationUnit.findOne({
        _id: parentId,
        institutionId: req.institution._id,
        isActive: true,
      });
      if (!parent) {
        return res.status(400).json({ success: false, message: 'Parent unit must belong to this institution' });
      }
    }
    const unit = await OrganizationUnit.create({
      institutionId: req.institution._id,
      parentId,
      type,
      code,
      name,
    });
    res.status(201).json({ success: true, organizationUnit: unit });
  } catch (error) {
    if (error.name === 'ValidationError' || error.code === 11000) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Organization unit creation error:', error);
    res.status(500).json({ success: false, message: 'Unable to create organization unit' });
  }
});

module.exports = router;
