const path = require('path');
const multer = require('multer');
const { IMAGE_TYPES, ALL_TEAM_FILE_TYPES } = require('../utils/fileValidation');

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max per image
    files: 5,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = IMAGE_TYPES[ext];
    // Preserve gif for backward compatibility on image-only routes
    const isGif = ext === '.gif' && file.mimetype === 'image/gif';
    if ((!allowedMimes || !allowedMimes.includes(file.mimetype)) && !isGif) {
      return cb(new Error('Only image files (PNG, JPG, JPEG, WEBP, GIF) are allowed.'));
    }
    cb(null, true);
  },
});

const uploadTeamFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max for presentations/PDFs
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = ALL_TEAM_FILE_TYPES[ext];
    if (!allowedMimes || !allowedMimes.includes(file.mimetype)) {
      return cb(new Error('Allowed files: PNG, JPG, JPEG, WEBP, PDF, PPT, PPTX.'));
    }
    cb(null, true);
  },
});

// Export uploadImage as default for existing routes, plus named exports
module.exports = uploadImage;
module.exports.uploadImage = uploadImage;
module.exports.uploadTeamFile = uploadTeamFile;
