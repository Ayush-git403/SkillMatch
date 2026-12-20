const multer = require('multer');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const handleResumeFile = (req, res, next) => {
  upload.single('resume')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'Resume must be under 5 MB' });
    }
    return res.status(400).json({ message: 'Upload failed' });
  });
};

module.exports = { handleResumeFile };
