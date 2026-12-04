const router = require('express').Router();
const { protect } = require('../middleware/auth');
const uploadImage = require('../middleware/upload');
const { uploadTeamFile } = require('../middleware/upload');
const {
  uploadLegacyImage,
  uploadTeamFile: uploadTeamFileCtrl,
  getTeamFiles,
  downloadFile,
  deleteFile,
} = require('../controllers/fileController');

router.post('/upload', protect, uploadImage.single('file'), uploadLegacyImage);
router.get('/team/:teamId', protect, getTeamFiles);
router.post('/team/:teamId', protect, uploadTeamFile.single('file'), uploadTeamFileCtrl);
router.get('/:id/download', protect, downloadFile);
router.delete('/:id', protect, deleteFile);

module.exports = router;
