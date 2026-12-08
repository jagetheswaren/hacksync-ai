const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    originalName: { type: String, required: true, trim: true, maxlength: 200 },
    fileCategory: {
      type: String,
      enum: ['image', 'pdf', 'presentation'],
      required: true,
    },
    mimeType: { type: String, required: true },
    extension: { type: String, required: true },
    size: { type: Number, required: true },
    url: { type: String, required: true },
    storage: { type: String, enum: ['cloudinary', 'local'], required: true },
    publicId: { type: String, default: '' },
    localPath: { type: String, default: '', select: false },
  },
  { timestamps: true }
);

fileSchema.index({ team: 1, createdAt: -1 });

module.exports = mongoose.model('File', fileSchema);
