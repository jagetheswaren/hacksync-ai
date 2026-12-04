const path = require('path');

const IMAGE_TYPES = {
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
};

const DOC_TYPES = {
  '.pdf': ['application/pdf'],
  '.ppt': ['application/vnd.ms-powerpoint'],
  '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
};

const ALL_TEAM_FILE_TYPES = { ...IMAGE_TYPES, ...DOC_TYPES };

function detectCategory(ext) {
  if (IMAGE_TYPES[ext]) return 'image';
  if (ext === '.pdf') return 'pdf';
  if (ext === '.ppt' || ext === '.pptx') return 'presentation';
  return null;
}

/**
 * Verify file buffer magic bytes so renamed files with spoofed MIME types are rejected.
 */
function verifyMagicBytes(buffer, ext) {
  if (!buffer || buffer.length < 4) return false;
  if (ext === '.png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === '.webp') {
    return (
      buffer.length >= 12 &&
      buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
      buffer.slice(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (ext === '.pdf') {
    return buffer.slice(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.pptx') {
    // OOXML PPTX is a ZIP container (PK\x03\x04)
    return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  }
  if (ext === '.ppt') {
    // Legacy OLE2 Compound Binary File
    return buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0;
  }
  return false;
}

function validateFileEntry(file, allowedMap = ALL_TEAM_FILE_TYPES) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedMimes = allowedMap[ext];
  if (!allowedMimes || !allowedMimes.includes(file.mimetype)) {
    return { valid: false, message: `Unsupported file type (${ext || file.mimetype}).` };
  }
  if (!verifyMagicBytes(file.buffer, ext)) {
    return { valid: false, message: `File contents do not match ${ext} signature.` };
  }
  return { valid: true, ext, category: detectCategory(ext) };
}

module.exports = {
  IMAGE_TYPES,
  DOC_TYPES,
  ALL_TEAM_FILE_TYPES,
  detectCategory,
  verifyMagicBytes,
  validateFileEntry,
};
