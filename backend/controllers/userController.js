const User = require('../models/User');
const { uploadImageBuffer } = require('../config/cloudinary');

exports.getUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort('-createdAt');
    res.json({ users });
  } catch (err) {
    next(err);
  }
};

exports.getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const isSelf = String(req.user._id) === String(req.params.id);
    const isOrganizer = req.user.role === 'organizer';
    if (!isSelf && !isOrganizer) {
      return res.status(403).json({ message: 'You can only update your own profile.' });
    }

    const { name, bio, skills, location, availability, role } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = String(name).trim();
    if (bio !== undefined) updates.bio = String(bio).trim();
    if (location !== undefined) updates.location = String(location).trim();
    if (availability !== undefined) updates.availability = String(availability).trim();
    if (skills !== undefined) {
      updates.skills = Array.isArray(skills)
        ? skills.map((s) => String(s).trim()).filter(Boolean)
        : String(skills).split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (role !== undefined && isOrganizer) {
      updates.role = role;
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).select('-password');

    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please attach an image file.' });
    }
    const { url } = await uploadImageBuffer(req.file.buffer, req.file.mimetype, 'hacksync/avatars');
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { photo: url },
      { new: true }
    ).select('-password');
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const isSelf = String(req.user._id) === String(req.params.id);
    const isOrganizer = req.user.role === 'organizer';
    if (!isSelf && !isOrganizer) {
      return res.status(403).json({ message: 'Not authorized to delete this user.' });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ message: 'User deleted.' });
  } catch (err) {
    next(err);
  }
};
