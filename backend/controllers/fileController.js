const fs = require('fs');
const File = require('../models/File');
const Team = require('../models/Team');
const { validateFileEntry } = require('../utils/fileValidation');
const { uploadImageBuffer, uploadTeamAsset, deleteStoredAsset } = require('../config/cloudinary');
const { isValidObjectId, escapeRegex, parsePagination } = require('../utils/validation');

const CATEGORY_MAX_BYTES = {
  image: 5 * 1024 * 1024,
  pdf: 15 * 1024 * 1024,
  presentation: 25 * 1024 * 1024,
};

async function requireTeamAccess(teamId, user) {
  if (!isValidObjectId(String(teamId))) {
    return { error: { status: 400, message: 'Invalid team ID format.' } };
  }
  const team = await Team.findById(teamId);
  if (!team) return { error: { status: 404, message: 'Team not found.' } };
  const isMember = team.members.some((m) => String(m) === String(user._id));
  if (!isMember && user.role !== 'organizer') {
    return { error: { status: 403, message: 'Access denied. You must be a member of this team.' } };
  }
  return { team };
}

// Preserved legacy image-only endpoint (POST /api/files/upload)
exports.uploadLegacyImage = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No image file provided.' });
    const check = validateFileEntry(req.file);
    if (!check.valid || check.category !== 'image') {
      return res.status(400).json({ message: check.message || 'Invalid image file.' });
    }
    const result = await uploadImageBuffer(req.file.buffer, req.file.mimetype, 'hacksync/files');
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
};

exports.uploadTeamFile = async (req, res, next) => {
  try {
    const { teamId } = req.params;
    const access = await requireTeamAccess(teamId, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

        const maxTeamFiles = Number(process.env.MAX_TEAM_FILES || 50);
    const existingCount = await File.countDocuments({ team: teamId });
    if (existingCount >= maxTeamFiles) {
      return res.status(400).json({ message: `Team file limit reached (${maxTeamFiles} files). Delete unused files first.` });
    }

    if (!req.file) return res.status(400).json({ message: 'Please attach a file to upload.' });

    const check = validateFileEntry(req.file);
    if (!check.valid) {
      return res.status(400).json({ message: check.message });
    }

    const maxBytes = CATEGORY_MAX_BYTES[check.category];
    if (req.file.size > maxBytes) {
      return res.status(400).json({
        message: `${check.category} files must be under ${Math.round(maxBytes / (1024 * 1024))} MB.`,
      });
    }

    const stored = await uploadTeamAsset({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      category: check.category,
      teamId,
    });

    const doc = await File.create({
      team: teamId,
      uploadedBy: req.user._id,
      originalName: req.file.originalname,
      fileCategory: check.category,
      mimeType: req.file.mimetype,
      extension: check.ext,
      size: req.file.size,
      url: stored.url || 'pending',
      storage: stored.storage,
      publicId: stored.publicId,
      localPath: stored.localPath,
    });

    if (stored.storage === 'local') {
      doc.url = `/api/files/${doc._id}/download`;
      await doc.save();
    }

    const populated = await File.findById(doc._id).populate('uploadedBy', 'name email role');
    res.status(201).json({ file: populated });
  } catch (err) {
    next(err);
  }
};

exports.getTeamFiles = async (req, res, next) => {
  try {
    const { teamId } = req.params;
    const access = await requireTeamAccess(teamId, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

    const { page, limit, skip, search } = parsePagination(req.query);
    const filter = { team: teamId };
    if (search) {
      filter.originalName = new RegExp(escapeRegex(search), 'i');
    }

    const [files, total] = await Promise.all([
      File.find(filter)
        .populate('uploadedBy', 'name email role')
        .sort('-createdAt')
        .skip(skip)
        .limit(limit),
      File.countDocuments(filter),
    ]);
    res.json({
      files,
      pagination: { page, limit, total, hasMore: skip + files.length < total },
    });
  } catch (err) {
    next(err);
  }
};

exports.downloadFile = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid file ID format.' });
    }
    const file = await File.findById(req.params.id).select('+localPath');
    if (!file) return res.status(404).json({ message: 'File not found.' });

    const access = await requireTeamAccess(file.team, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    const safeName = file.originalName.replace(/["\r\n]/g, '_');

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);

    if (file.storage === 'cloudinary' && file.url) {
      const upstream = await fetch(file.url);
      if (!upstream.ok) return res.status(502).json({ message: 'Failed to retrieve file from Cloudinary.' });
      const arrBuf = await upstream.arrayBuffer();
      return res.send(Buffer.from(arrBuf));
    }

    if (!file.localPath || !fs.existsSync(file.localPath)) {
      return res.status(404).json({ message: 'Stored file missing on server.' });
    }

    return res.sendFile(file.localPath);
  } catch (err) {
    next(err);
  }
};

exports.deleteFile = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid file ID format.' });
    }
    const file = await File.findById(req.params.id).select('+localPath');
    if (!file) return res.status(404).json({ message: 'File not found.' });

    const team = await Team.findById(file.team);
    const isUploader = String(file.uploadedBy) === String(req.user._id);
    const isLeader = team && String(team.leader) === String(req.user._id);
    const isOrganizer = req.user.role === 'organizer';

    if (!isUploader && !isLeader && !isOrganizer) {
      return res.status(403).json({ message: 'Only the uploader, team leader, or organizer can delete this file.' });
    }

    await deleteStoredAsset(file);
    await file.deleteOne();
    res.json({ message: 'File deleted.' });
  } catch (err) {
    next(err);
  }
};
