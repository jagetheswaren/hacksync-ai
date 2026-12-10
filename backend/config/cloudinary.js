const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { v2: cloudinary } = require('cloudinary');

function isCloudinaryConfigured() {
  return (
    Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
    Boolean(process.env.CLOUDINARY_API_KEY) &&
    Boolean(process.env.CLOUDINARY_API_SECRET)
  );
}

const hasCloudinary = isCloudinaryConfigured();

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

const UPLOADS_ROOT = path.join(__dirname, '..', 'uploads');

/**
 * Upload an image buffer (for avatars/submissions) using Cloudinary when configured,
 * or local disk storage (never oversized data URIs in MongoDB for team files).
 */
function assertStorageAvailable() {
  if (
    process.env.NODE_ENV === 'production' &&
    !isCloudinaryConfigured() &&
    process.env.ALLOW_LOCAL_UPLOADS !== 'true'
  ) {
    const err = new Error('Cloudinary storage is required in production.');
    err.statusCode = 503;
    throw err;
  }
}

async function uploadImageBuffer(buffer, mimetype, folder = 'hacksync') {
  assertStorageAvailable();
  if (!isCloudinaryConfigured()) {
    const base64 = buffer.toString('base64');
    return {
      url: `data:${mimetype};base64,${base64}`,
      publicId: `local_${Date.now()}`,
      storage: 'local',
    };
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error) return reject(error);
        resolve({ url: result.secure_url, publicId: result.public_id, storage: 'cloudinary' });
      }
    );
    stream.end(buffer);
  });
}

/**
 * Upload a validated team file (image, PDF, PPT, PPTX) to Cloudinary when configured,
 * or to gitignored local disk storage (never storing large base64 data URIs in MongoDB).
 */
async function uploadTeamAsset({ buffer, originalName, category, teamId }) {
  assertStorageAvailable();
  const safeExt = path.extname(originalName || '').toLowerCase();

  if (isCloudinaryConfigured()) {
    const folder = category === 'image' ? `hacksync/teams/${teamId}/images` : `hacksync/teams/${teamId}/documents`;
    const resourceType = category === 'image' ? 'image' : 'raw';
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: resourceType,
          use_filename: true,
          unique_filename: true,
        },
        (error, result) => {
          if (error) return reject(error);
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            storage: 'cloudinary',
            localPath: '',
          });
        }
      );
      stream.end(buffer);
    });
  }

  const teamDir = path.join(UPLOADS_ROOT, `team_${teamId}`);
  fs.mkdirSync(teamDir, { recursive: true });
  const storedName = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}${safeExt}`;
  const fullPath = path.join(teamDir, storedName);
  fs.writeFileSync(fullPath, buffer);

  return {
    url: '',
    publicId: storedName,
    storage: 'local',
    localPath: fullPath,
  };
}

async function deleteStoredAsset(fileDoc) {
  if (fileDoc.storage === 'cloudinary' && fileDoc.publicId && isCloudinaryConfigured()) {
    const resourceType = fileDoc.fileCategory === 'image' ? 'image' : 'raw';
    await cloudinary.uploader.destroy(fileDoc.publicId, { resource_type: resourceType });
    return;
  }
  if (fileDoc.storage === 'local' && fileDoc.localPath && fs.existsSync(fileDoc.localPath)) {
    fs.unlinkSync(fileDoc.localPath);
  }
}

module.exports = {
  cloudinary,
  hasCloudinary,
  isCloudinaryConfigured,
  uploadImageBuffer,
  uploadTeamAsset,
  deleteStoredAsset,
};
