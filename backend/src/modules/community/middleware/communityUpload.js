const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const COMMUNITY_UPLOAD_DIR = path.resolve(__dirname, '../../../../data/uploads/community');
if (!fs.existsSync(COMMUNITY_UPLOAD_DIR)) {
  fs.mkdirSync(COMMUNITY_UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXT_TO_MIMES = {
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.ppt': ['application/vnd.ms-powerpoint'],
  '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  '.txt': ['text/plain'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
};

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, COMMUNITY_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').replace(/[^a-zA-Z0-9.]/g, '').toLowerCase();
    cb(null, `comm-${crypto.randomUUID()}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedMimes = ALLOWED_EXT_TO_MIMES[ext];
  if (!allowedMimes) {
    const err = new Error(
      `Unsupported file extension (${ext || 'unknown'}). Allowed: PDF, Word, Excel, PowerPoint, TXT, PNG, JPG, JPEG, WEBP.`
    );
    err.statusCode = 400;
    return cb(err);
  }
  const mime = String(file.mimetype || '').toLowerCase();
  if (!allowedMimes.includes(mime) && mime !== 'application/octet-stream') {
    const err = new Error(`Invalid MIME type (${mime}) for extension ${ext}.`);
    err.statusCode = 400;
    return cb(err);
  }
  cb(null, true);
};

const communityUpload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 3 },
  fileFilter,
});

module.exports = {
  communityUpload,
  COMMUNITY_UPLOAD_DIR,
  MAX_FILE_SIZE_BYTES,
  ALLOWED_EXT_TO_MIMES,
};
