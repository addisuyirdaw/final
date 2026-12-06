const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Carousel = require('../models/Carousel');
const { protect, carouselAdminOnly } = require('../middleware/auth');

// --- Multer Storage Config ---
const uploadsDir = path.join(__dirname, '../uploads/carousel');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `carousel-${unique}${path.extname(file.originalname)}`);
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

// @route  GET /api/carousel/get
// @desc   Fetch all active carousel slides (public) — ordered first, then newest
router.get('/get', async (req, res) => {
  try {
    const slides = await Carousel.find({ isActive: true })
      .sort({ order: 1, createdAt: -1 })
      .select('imageUrl title description caption ctaText ctaUrl tag order isActive createdAt');

    res.json({ success: true, slides });
  } catch (err) {
    console.error('Carousel GET error:', err);
    res.status(500).json({ success: false, message: 'Server error fetching carousel' });
  }
});

// @route  GET /api/carousel/all
// @desc   Fetch ALL slides including inactive (admin only)
router.get('/all', protect, carouselAdminOnly, async (req, res) => {
  try {
    const slides = await Carousel.find()
      .sort({ order: 1, createdAt: -1 })
      .populate('uploadedBy', 'name email');

    res.json({ success: true, slides });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route  POST /api/carousel/upload
// @desc   Upload a new carousel slide (admin only)
router.post('/upload', protect, carouselAdminOnly, upload.single('image'), async (req, res) => {
  try {
    const {
      title = '',
      description = '',
      caption = '',
      ctaText = '',
      ctaUrl = '',
      tag = '',
      order,
      isActive,
      imageUrl: bodyImageUrl
    } = req.body;

    if (!req.file && !bodyImageUrl) {
      return res.status(400).json({ success: false, message: 'No image file or URL provided' });
    }

    let imageUrl = bodyImageUrl ? String(bodyImageUrl).trim() : '';
    let fileData;
    let fileName;
    let fileMimeType;

    if (req.file) {
      imageUrl = `/uploads/carousel/${req.file.filename}`;
      try {
        const buf = fs.readFileSync(req.file.path);
        fileData = buf.toString('base64');
        fileName = req.file.originalname;
        fileMimeType = req.file.mimetype;
      } catch (e) {
        console.error('Carousel upload: fileData read error', e.message);
      }
    }

    let resolvedOrder = 0;
    if (order !== undefined && order !== '' && !Number.isNaN(Number(order))) {
      resolvedOrder = parseInt(order, 10);
    } else {
      const lastSlide = await Carousel.findOne().sort({ order: -1 }).select('order').lean();
      resolvedOrder = lastSlide ? (Number(lastSlide.order) || 0) + 1 : 0;
    }

    const activeFlag = isActive === undefined ? true : (isActive === true || isActive === 'true');

    const slide = await Carousel.create({
      imageUrl,
      fileData,
      fileName,
      fileMimeType,
      title: String(title || '').trim(),
      description: String(description || '').trim(),
      caption: String(caption || '').trim(),
      ctaText: String(ctaText || '').trim(),
      ctaUrl: String(ctaUrl || '').trim(),
      tag: String(tag || '').trim(),
      order: resolvedOrder,
      isActive: activeFlag,
      uploadedBy: req.user._id
    });

    res.status(201).json({ success: true, message: 'Slide created successfully', slide });
  } catch (err) {
    console.error('Carousel upload error:', err);
    res.status(500).json({ success: false, message: err.message || 'Upload failed' });
  }
});

// @route  PATCH /api/carousel/reorder
// @desc   Persist ordered slide IDs or explicit { id, order } array (admin only)
router.patch('/reorder', protect, carouselAdminOnly, async (req, res) => {
  try {
    const { slideIds, orders } = req.body;
    const ops = [];

    if (Array.isArray(slideIds) && slideIds.length > 0) {
      slideIds.forEach((id, index) => {
        if (id) {
          ops.push({
            updateOne: {
              filter: { _id: id },
              update: { $set: { order: index } }
            }
          });
        }
      });
    } else if (Array.isArray(orders) && orders.length > 0) {
      orders.forEach((item, index) => {
        if (item && item.id) {
          const parsed = Number(item.order);
          ops.push({
            updateOne: {
              filter: { _id: item.id },
              update: { $set: { order: Number.isNaN(parsed) ? index : parsed } }
            }
          });
        }
      });
    } else {
      return res.status(400).json({ success: false, message: 'slideIds or orders array is required' });
    }

    if (ops.length > 0) {
      await Carousel.bulkWrite(ops);
    }

    const slides = await Carousel.find()
      .sort({ order: 1, createdAt: -1 })
      .populate('uploadedBy', 'name email');

    res.json({ success: true, slides });
  } catch (err) {
    console.error('Carousel reorder error:', err);
    res.status(500).json({ success: false, message: 'Failed to reorder slides' });
  }
});

// @route  PATCH /api/carousel/:id
// @desc   Update slide metadata, image, order, or isActive (admin only)
router.patch('/:id', protect, carouselAdminOnly, upload.single('image'), async (req, res) => {
  try {
    const { title, description, caption, ctaText, ctaUrl, tag, order, isActive, imageUrl } = req.body;
    const update = {};
    if (title !== undefined) update.title = String(title).trim();
    if (description !== undefined) update.description = String(description).trim();
    if (caption !== undefined) update.caption = String(caption).trim();
    if (ctaText !== undefined) update.ctaText = String(ctaText).trim();
    if (ctaUrl !== undefined) update.ctaUrl = String(ctaUrl).trim();
    if (tag !== undefined) update.tag = String(tag).trim();
    if (order !== undefined && order !== '' && !Number.isNaN(Number(order))) {
      update.order = parseInt(order, 10);
    }
    if (isActive !== undefined) {
      update.isActive = isActive === true || isActive === 'true';
    }
    if (req.file) {
      update.imageUrl = `/uploads/carousel/${req.file.filename}`;
      try {
        const buf = fs.readFileSync(req.file.path);
        update.fileData = buf.toString('base64');
        update.fileName = req.file.originalname;
        update.fileMimeType = req.file.mimetype;
      } catch (e) {
        console.error('Carousel update: fileData read error', e.message);
      }
    } else if (imageUrl !== undefined && String(imageUrl).trim()) {
      update.imageUrl = String(imageUrl).trim();
    }

    const slide = await Carousel.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!slide) return res.status(404).json({ success: false, message: 'Slide not found' });

    res.json({ success: true, slide });
  } catch (err) {
    console.error('Carousel update error:', err);
    res.status(500).json({ success: false, message: err.message || 'Server error' });
  }
});

// @route  DELETE /api/carousel/:id
// @desc   Delete a carousel slide (admin only)
router.delete('/:id', protect, carouselAdminOnly, async (req, res) => {
  try {
    const slide = await Carousel.findById(req.params.id);
    if (!slide) return res.status(404).json({ success: false, message: 'Slide not found' });

    // Remove physical file
    const filePath = path.join(__dirname, '..', slide.imageUrl);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    await slide.deleteOne();

    res.json({ success: true, message: 'Slide deleted' });
  } catch (err) {
    console.error('Carousel delete error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
