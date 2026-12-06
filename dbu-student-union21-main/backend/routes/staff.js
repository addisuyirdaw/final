const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Staff = require('../models/Staff');
const StaffSignatureAsset = require('../models/StaffSignatureAsset');
const { protect, systemAdminOnly } = require('../middleware/auth');
const User = require('../models/User');
const {
  getCertificateSignatoryPosition,
  getCertificateSignatoryManagementRecords,
  validateCertificateSignatoryForManagement,
} = require('../services/certificateSignatories');

// Multer Storage Config
const uploadsDir = path.join(__dirname, '../uploads/leadership');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `leadership-${unique}${path.extname(file.originalname)}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|gif|webp/;
  const ext = allowed.test(path.extname(file.originalname).toLowerCase());
  const mime = allowed.test(file.mimetype);
  if (ext && mime) return cb(null, true);
  cb(new Error('Only image files (jpg, png, gif, webp) are allowed'));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

const signatureUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

const STAFF_PROFILE_FIELDS = new Set([
  'name',
  'title',
  'nameAm',
  'titleAm',
  'signatureUrl',
  'pageGroup',
  'department',
  'background',
  'responsibility',
  'order',
  'isActive',
  'priority',
  'imageUrl',
]);

function hasOnlyStaffProfileFields(body) {
  return (
    body &&
    typeof body === 'object' &&
    !Array.isArray(body) &&
    Object.keys(body).every(
      (field) =>
        STAFF_PROFILE_FIELDS.has(field) &&
        !field.startsWith('$') &&
        !field.includes('.')
    )
  );
}

function detectSignatureMimeType(buffer) {
  if (
    buffer.length >= 45 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    let offset = 8;
    let hasHeader = false;
    let hasImageData = false;
    let hasEnd = false;

    while (offset + 12 <= buffer.length) {
      const chunkLength = buffer.readUInt32BE(offset);
      const chunkEnd = offset + chunkLength + 12;
      if (chunkEnd > buffer.length) return null;

      const chunkType = buffer.toString('ascii', offset + 4, offset + 8);
      if (!hasHeader) {
        if (chunkType !== 'IHDR' || chunkLength !== 13) return null;
        hasHeader = true;
        if (buffer.readUInt32BE(offset + 8) === 0 || buffer.readUInt32BE(offset + 12) === 0) {
          return null;
        }
      } else if (chunkType === 'IHDR') {
        return null;
      }

      if (chunkType === 'IDAT') hasImageData = true;
      if (chunkType === 'IEND') {
        if (chunkLength !== 0) return null;
        hasEnd = true;
        offset = chunkEnd;
        break;
      }
      offset = chunkEnd;
    }

    if (hasHeader && hasImageData && hasEnd && offset === buffer.length) return 'image/png';
  }
  if (
    buffer.length >= 4 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff &&
    buffer[buffer.length - 2] === 0xff &&
    buffer[buffer.length - 1] === 0xd9
  ) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 14 &&
    ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6)) &&
    buffer[buffer.length - 1] === 0x3b
  ) {
    return 'image/gif';
  }
  if (
    buffer.length >= 20 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP' &&
    buffer.readUInt32LE(4) + 8 === buffer.length
  ) {
    return 'image/webp';
  }
  return null;
}

function rejectManagedSignatureUrl(res) {
  return res.status(400).json({
    success: false,
    message: 'Signature URLs are managed by the certificate signatory upload endpoint.',
  });
}

async function validateCanonicalStaffMutation({
  current,
  pageGroup,
  title,
  isActive,
  name,
  nameAm,
  titleAm,
}) {
  const currentPosition = current
    ? getCertificateSignatoryPosition(current.pageGroup, current.title)
    : null;
  if (
    currentPosition &&
    (pageGroup !== current.pageGroup || title !== current.title)
  ) {
    return {
      status: 409,
      message: 'A canonical signatory record must keep its official page group and title.',
    };
  }

  const nextPosition = getCertificateSignatoryPosition(pageGroup, title);
  if (!nextPosition || isActive !== true) return null;

  const otherActive = await Staff.find({
    pageGroup: nextPosition.pageGroup,
    isActive: true,
    ...(current ? { _id: { $ne: current._id } } : {}),
  })
    .select('title')
    .lean();
  if (
    otherActive.some(
      (record) =>
        getCertificateSignatoryPosition(nextPosition.pageGroup, record.title)?.key ===
        nextPosition.key
    )
  ) {
    return {
      status: 409,
      message: `An active ${nextPosition.label} record already exists. Deactivate or resolve it before saving another.`,
    };
  }
  if (name !== undefined && !String(name).trim()) {
    return { status: 400, message: 'English name is required for an active signatory.' };
  }
  for (const [field, value] of [['nameAm', nameAm], ['titleAm', titleAm]]) {
    if (value !== undefined && value && !/[\u1200-\u137F]/.test(String(value))) {
      return { status: 400, message: `${field} must contain Amharic text.` };
    }
    if (value !== undefined && /[A-Za-z]/.test(String(value || ''))) {
      return { status: 400, message: `${field} must not contain English text.` };
    }
  }
  return null;
}

// Immutable signature assets are kept in a dedicated collection so replacing
// a signature never overwrites an asset referenced by an issued certificate.
router.get('/signatures/:staffId/:assetId', async (req, res) => {
  try {
    const { staffId, assetId } = req.params;
    if (
      !mongoose.Types.ObjectId.isValid(staffId) ||
      !mongoose.Types.ObjectId.isValid(assetId)
    ) {
      return res.status(404).end();
    }

    const asset = await StaffSignatureAsset.findOne({ _id: assetId, staffId })
      .select('+data')
      .lean();
    if (!asset) return res.status(404).end();

    res.set({
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Type': asset.mimeType,
      'X-Content-Type-Options': 'nosniff',
    });
    return res.send(Buffer.from(asset.data, 'base64'));
  } catch (err) {
    console.error('Signature asset retrieval failed:', err.message);
    return res.status(500).end();
  }
});

router.get('/admin/certificate-signatories', protect, systemAdminOnly, async (_req, res) => {
  try {
    const positions = await getCertificateSignatoryManagementRecords();
    return res.json({
      success: true,
      positions: positions.map(({ position, matchCount, records }) => ({
        key: position.key,
        label: position.label,
        pageGroup: position.pageGroup,
        officialTitle: position.officialTitle,
        priority: position.priority,
        matchCount,
        records,
      })),
    });
  } catch (err) {
    console.error('Certificate signatory list failed:', err.message);
    return res.status(500).json({ success: false, message: 'Could not load certificate signatories.' });
  }
});

router.put(
  '/admin/certificate-signatories/:staffId',
  protect,
  systemAdminOnly,
  signatureUpload.single('signature'),
  async (req, res) => {
    try {
      const { staffId } = req.params;
      if (!mongoose.Types.ObjectId.isValid(staffId)) {
        return res.status(404).json({ success: false, message: 'Staff record not found.' });
      }

      const forbiddenFields = ['title', 'pageGroup', 'isActive', 'priority', 'signatureUrl'];
      if (forbiddenFields.some((field) => Object.prototype.hasOwnProperty.call(req.body, field))) {
        return res.status(400).json({
          success: false,
          message: 'Official title, page group, active status, priority, and signature URL cannot be set by this endpoint.',
        });
      }

      const validation = await validateCertificateSignatoryForManagement(staffId);
      if (validation.error) {
        return res.status(validation.error.status).json({
          success: false,
          message: validation.error.message,
        });
      }

      const { position, record } = validation;
      const allowedFields = ['name', 'nameAm', 'titleAm'];
      if (Object.keys(req.body).some((field) => !allowedFields.includes(field))) {
        return res.status(400).json({ success: false, message: 'Unsupported certificate signatory field.' });
      }

      const update = {};
      if (req.body.name !== undefined) {
        update.name = String(req.body.name).trim();
        if (!update.name) {
          return res.status(400).json({ success: false, message: 'English name is required.' });
        }
      }
      for (const field of ['nameAm', 'titleAm']) {
        if (req.body[field] !== undefined) {
          update[field] = String(req.body[field]).trim();
          if (update[field] && !/[\u1200-\u137F]/.test(update[field])) {
            return res.status(400).json({
              success: false,
              message: `${field} must contain Amharic text.`,
            });
          }
          if (/[A-Za-z]/.test(update[field])) {
            return res.status(400).json({
              success: false,
              message: `${field} must not contain English text.`,
            });
          }
        }
      }
      if (req.file) {
        const mimeType = detectSignatureMimeType(req.file.buffer);
        if (!mimeType) {
          return res.status(400).json({
            success: false,
            message: 'Signature must be a PNG, JPEG, GIF, or WebP image.',
          });
        }
        const asset = await StaffSignatureAsset.create({
          staffId: record._id,
          data: req.file.buffer.toString('base64'),
          mimeType,
          fileName: path.basename(req.file.originalname || 'signature'),
          sha256: crypto.createHash('sha256').update(req.file.buffer).digest('hex'),
        });
        update.signatureUrl = `/api/staff/signatures/${record._id}/${asset._id}`;
      }
      if (Object.keys(update).length === 0) {
        return res.status(400).json({ success: false, message: 'No signatory changes were provided.' });
      }

      const result = await Staff.updateOne(
        {
          _id: record._id,
          pageGroup: position.pageGroup,
          title: record.title,
          isActive: true,
        },
        { $set: update }
      );
      if (result.matchedCount !== 1) {
        return res.status(409).json({
          success: false,
          message: 'The official record changed during save. Reload the signatories and try again.',
        });
      }

      const updatedRecord = await Staff.findById(record._id)
        .select('_id name nameAm title titleAm signatureUrl priority pageGroup isActive')
        .lean();
      return res.json({ success: true, position: position.key, record: updatedRecord });
    } catch (err) {
      console.error('Certificate signatory update failed:', err.message);
      return res.status(500).json({ success: false, message: 'Could not save certificate signatory.' });
    }
  }
);

// @route  GET /api/staff
// @desc   Fetch staff profiles (public), optionally filtered by pageGroup query
router.get('/', async (req, res) => {
  try {
    const filter = { isActive: true };
    if (req.query.pageGroup) {
      filter.pageGroup = req.query.pageGroup;
    }
    if (req.query.department) {
      filter.department = req.query.department;
    }
    const profiles = await Staff.find(filter)
      .sort({ priority: 1, createdAt: -1 });
    res.json({ success: true, profiles });
  } catch (err) {
    console.error('Staff GET error:', err);
    res.status(500).json({ success: false, message: 'Server error fetching staff members' });
  }
});

// @route  GET /api/staff/admin/all
// @desc   Fetch all staff profiles including inactive (admin), optionally filtered by pageGroup
router.get('/admin/all', protect, systemAdminOnly, async (req, res) => {
  try {
    const filter = {};
    if (req.query.pageGroup) {
      filter.pageGroup = req.query.pageGroup;
    }
    if (req.query.department) {
      filter.department = req.query.department;
    }
    const profiles = await Staff.find(filter)
      .sort({ priority: 1, createdAt: -1 });
    res.json({ success: true, profiles });
  } catch (err) {
    console.error('Staff admin GET error:', err);
    res.status(500).json({ success: false, message: 'Server error fetching staff' });
  }
});

// @route  GET /api/staff/:id
// @desc   Fetch a specific staff profile by ID (public)
router.get('/:id', async (req, res) => {
  try {
    const profile = await Staff.findById(req.params.id);
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Profile not found' });
    }
    res.json({ success: true, profile });
  } catch (err) {
    console.error('Staff profile GET error:', err);
    res.status(500).json({ success: false, message: 'Server error fetching profile' });
  }
});

// @route  POST /api/staff
// @desc   Create a new staff profile (admin only)
router.post('/', protect, systemAdminOnly, upload.single('image'), async (req, res) => {
  try {
    if (!hasOnlyStaffProfileFields(req.body)) {
      return res.status(400).json({ success: false, message: 'Unsupported staff profile field.' });
    }

    const {
      name,
      title,
      nameAm,
      titleAm,
      signatureUrl,
      pageGroup,
      department,
      background,
      responsibility,
      order,
      isActive
    } = req.body;

    if (String(signatureUrl || '').trim()) return rejectManagedSignatureUrl(res);

    if (!name || !title || !pageGroup || !department || !background || !responsibility) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    const activeStatus = isActive !== undefined
      ? (isActive === 'true' || isActive === true)
      : true;
    const canonicalError = await validateCanonicalStaffMutation({
      pageGroup,
      title,
      isActive: activeStatus,
      name,
      nameAm,
      titleAm,
    });
    if (canonicalError) {
      return res.status(canonicalError.status).json({
        success: false,
        message: canonicalError.message,
      });
    }

    let imageUrl = '';
    let fileData, fileName, fileMimeType;
    if (req.file) {
      // Copy to the root uploads folder for static routing compatibility
      const parentDir = path.join(__dirname, '../uploads');
      if (!fs.existsSync(parentDir)) {
        fs.mkdirSync(parentDir, { recursive: true });
      }
      const destPath = path.join(parentDir, req.file.filename);
      fs.copyFileSync(req.file.path, destPath);
      imageUrl = `/uploads/${req.file.filename}`;
      // Read and store base64 backup in MongoDB for self-healing
      try {
        const buf = fs.readFileSync(req.file.path);
        fileData = buf.toString('base64');
        fileName = req.file.originalname;
        fileMimeType = req.file.mimetype;
      } catch (e) { console.error('Staff POST: fileData read error', e.message); }
    } else if (req.body.imageUrl) {
      imageUrl = req.body.imageUrl;
    }

    const profile = await Staff.create({
      name,
      title,
      nameAm,
      titleAm,
      signatureUrl,
      pageGroup,
      department,
      background,
      responsibility,
      imageUrl,
      fileData,
      fileName,
      fileMimeType,
      priority: parseInt(req.body.priority) || 10,
      order: parseInt(order) || 0,
      isActive: activeStatus
    });

    res.status(201).json({ success: true, message: 'Staff profile created successfully', profile });
  } catch (err) {
    console.error('Staff profile create error:', err);
    res.status(500).json({ success: false, message: err.message || 'Creation failed' });
  }
});

// @route  PUT /api/staff/:id
// @desc   Update a staff profile by ID (admin only)
router.put('/:id', protect, systemAdminOnly, upload.single('image'), async (req, res) => {
  try {
    if (!hasOnlyStaffProfileFields(req.body)) {
      return res.status(400).json({ success: false, message: 'Unsupported staff profile field.' });
    }

    const updateData = { ...req.body };
    const existing = await Staff.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Profile not found' });
    if (Object.prototype.hasOwnProperty.call(updateData, 'signatureUrl')) {
      if (
        String(updateData.signatureUrl || '').trim() !==
        String(existing.signatureUrl || '').trim()
      ) {
        return rejectManagedSignatureUrl(res);
      }
      delete updateData.signatureUrl;
    }
    if (req.file) {
      // Copy to the root uploads folder for static routing compatibility
      const parentDir = path.join(__dirname, '../uploads');
      if (!fs.existsSync(parentDir)) {
        fs.mkdirSync(parentDir, { recursive: true });
      }
      const destPath = path.join(parentDir, req.file.filename);
      fs.copyFileSync(req.file.path, destPath);
      updateData.imageUrl = `/uploads/${req.file.filename}`;
      // Read and store base64 backup in MongoDB for self-healing
      try {
        const buf = fs.readFileSync(req.file.path);
        updateData.fileData = buf.toString('base64');
        updateData.fileName = req.file.originalname;
        updateData.fileMimeType = req.file.mimetype;
      } catch (e) { console.error('Staff PUT: fileData read error', e.message); }
    }

    if (updateData.priority !== undefined) updateData.priority = parseInt(updateData.priority) || 10;
    if (updateData.order !== undefined) updateData.order = parseInt(updateData.order) || 0;
    if (updateData.isActive !== undefined) updateData.isActive = updateData.isActive === 'true' || updateData.isActive === true;

    const canonicalError = await validateCanonicalStaffMutation({
      current: existing,
      pageGroup: updateData.pageGroup ?? existing.pageGroup,
      title: updateData.title ?? existing.title,
      isActive: updateData.isActive ?? existing.isActive,
      name: updateData.name,
      nameAm: updateData.nameAm,
      titleAm: updateData.titleAm,
    });
    if (canonicalError) {
      return res.status(canonicalError.status).json({
        success: false,
        message: canonicalError.message,
      });
    }

    const updatedStaff = await Staff.findByIdAndUpdate(req.params.id, updateData, { new: true });
    
    if (!updatedStaff) return res.status(404).json({ success: false, error: 'Profile not found' });
    
    // Sync isActive status to matching User accounts
    if (updateData.isActive !== undefined) {
      try {
        const titleWords = ['asst', 'prof', 'mrs', 'mr', 'dr', 'phd', 'admin', 'administrator', 'system', 'president', 'office', 'dean', 'vice', 'ato'];
        const staffNameWords = updatedStaff.name
          .toLowerCase()
          .replace(/[^a-z0-9 ]/g, '')
          .split(' ')
          .filter(w => w.length > 2 && !titleWords.includes(w));

        const users = await User.find({});
        const matchingUsers = users.filter(u => {
          const userNameLower = u.name.toLowerCase();
          return staffNameWords.some(word => userNameLower.includes(word)) ||
                 userNameLower.split(' ').some(word => word.length > 2 && !titleWords.includes(word) && updatedStaff.name.toLowerCase().includes(word));
        });

        if (matchingUsers.length > 0) {
          const ids = matchingUsers.map(u => u._id);
          await User.updateMany({ _id: { $in: ids } }, { isActive: updatedStaff.isActive });
          console.log(`[Sync] Updated isActive to ${updatedStaff.isActive} for ${matchingUsers.length} user accounts matching '${updatedStaff.name}'`);
        }
      } catch (err) {
        console.error('[Sync] Error syncing user active status:', err);
      }
    }
    
    // Return backward-compatible response object
    const responseObj = updatedStaff.toObject();
    responseObj.success = true;
    responseObj.profile = updatedStaff;

    res.status(200).json(responseObj);
  } catch (error) {
    console.error('Staff profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile data matrix' });
  }
});

// Also support PATCH /api/staff/:id for flexibility
router.patch('/:id', protect, systemAdminOnly, upload.single('image'), async (req, res) => {
  try {
    if (!hasOnlyStaffProfileFields(req.body)) {
      return res.status(400).json({ success: false, message: 'Unsupported staff profile field.' });
    }

    const {
      name,
      title,
      nameAm,
      titleAm,
      signatureUrl,
      pageGroup,
      department,
      background,
      responsibility,
      order,
      isActive,
      priority
    } = req.body;

    const existing = await Staff.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Profile not found' });
    if (Object.prototype.hasOwnProperty.call(req.body, 'signatureUrl')) {
      if (
        String(req.body.signatureUrl || '').trim() !==
        String(existing.signatureUrl || '').trim()
      ) {
        return rejectManagedSignatureUrl(res);
      }
    }
    
    let updateData = {};
    if (name !== undefined) updateData.name = name;
    if (title !== undefined) updateData.title = title;
    if (nameAm !== undefined) updateData.nameAm = nameAm;
    if (titleAm !== undefined) updateData.titleAm = titleAm;
    if (signatureUrl !== undefined) updateData.signatureUrl = signatureUrl;
    if (pageGroup !== undefined) updateData.pageGroup = pageGroup;
    if (department !== undefined) updateData.department = department;
    if (background !== undefined) updateData.background = background;
    if (responsibility !== undefined) updateData.responsibility = responsibility;
    if (order !== undefined) updateData.order = parseInt(order) || 0;
    if (isActive !== undefined) updateData.isActive = isActive === 'true' || isActive === true;
    if (priority !== undefined) updateData.priority = parseInt(priority) || 10;

    const canonicalError = await validateCanonicalStaffMutation({
      current: existing,
      pageGroup: updateData.pageGroup ?? existing.pageGroup,
      title: updateData.title ?? existing.title,
      isActive: updateData.isActive ?? existing.isActive,
      name: updateData.name,
      nameAm: updateData.nameAm,
      titleAm: updateData.titleAm,
    });
    if (canonicalError) {
      return res.status(canonicalError.status).json({
        success: false,
        message: canonicalError.message,
      });
    }
    
    if (req.file) {
      updateData.imageUrl = `/uploads/leadership/${req.file.filename}`;
      // Read and store base64 backup in MongoDB for self-healing
      try {
        const buf = fs.readFileSync(req.file.path);
        updateData.fileData = buf.toString('base64');
        updateData.fileName = req.file.originalname;
        updateData.fileMimeType = req.file.mimetype;
      } catch (e) { console.error('Staff PATCH: fileData read error', e.message); }
    }

    const profile = await Staff.findByIdAndUpdate(req.params.id, updateData, { new: true });
    
    if (!profile) return res.status(404).json({ success: false, message: 'Profile not found' });

    // Sync isActive status to matching User accounts
    if (isActive !== undefined) {
      try {
        const titleWords = ['asst', 'prof', 'mrs', 'mr', 'dr', 'phd', 'admin', 'administrator', 'system', 'president', 'office', 'dean', 'vice', 'ato'];
        const staffNameWords = profile.name
          .toLowerCase()
          .replace(/[^a-z0-9 ]/g, '')
          .split(' ')
          .filter(w => w.length > 2 && !titleWords.includes(w));

        const users = await User.find({});
        const matchingUsers = users.filter(u => {
          const userNameLower = u.name.toLowerCase();
          return staffNameWords.some(word => userNameLower.includes(word)) ||
                 userNameLower.split(' ').some(word => word.length > 2 && !titleWords.includes(word) && profile.name.toLowerCase().includes(word));
        });

        if (matchingUsers.length > 0) {
          const ids = matchingUsers.map(u => u._id);
          await User.updateMany({ _id: { $in: ids } }, { isActive: profile.isActive });
          console.log(`[Sync] Updated isActive to ${profile.isActive} for ${matchingUsers.length} user accounts matching '${profile.name}'`);
        }
      } catch (err) {
        console.error('[Sync] Error syncing user active status:', err);
      }
    }
    
    res.json({ success: true, message: 'Profile updated successfully', profile });
  } catch (err) {
    console.error('Staff profile patch error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route  DELETE /api/staff/:id
// @desc   Delete a staff profile (admin only)
router.delete('/:id', protect, systemAdminOnly, async (req, res) => {
  try {
    const profile = await Staff.findById(req.params.id);
    if (!profile) return res.status(404).json({ success: false, message: 'Profile not found' });

    // Remove physical file if it exists and is local
    if (profile.imageUrl && profile.imageUrl.startsWith('/uploads')) {
        const filePath = path.join(__dirname, '..', profile.imageUrl);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }

    await profile.deleteOne();

    res.json({ success: true, message: 'Profile deleted successfully' });
  } catch (err) {
    console.error('Staff profile delete error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
