const mongoose = require('mongoose');

const staffSignatureAssetSchema = new mongoose.Schema(
  {
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      required: true,
      index: true,
    },
    data: { type: String, required: true, select: false },
    mimeType: {
      type: String,
      required: true,
      enum: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
    },
    fileName: { type: String, required: true },
    sha256: { type: String, required: true },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('StaffSignatureAsset', staffSignatureAssetSchema);
