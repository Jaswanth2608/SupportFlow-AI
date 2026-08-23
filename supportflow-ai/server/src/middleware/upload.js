/**
 * Multer middleware for handling ticket attachments.
 *
 * - In-memory storage (no disk writes)
 * - 10 MB max file size
 * - Accepts PDF, PNG, JPG, JPEG (MIME type + extension validation)
 */

import multer from 'multer';
import path from 'path';

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIMES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
];

const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg'];

const MIME_ERROR = 'Only PDF, PNG, JPG, and JPEG files are allowed';
const EXT_ERROR = 'Only PDF, PNG, JPG, and JPEG files are allowed';

const storage = multer.memoryStorage();

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIMES.includes(file.mimetype)) {
    return cb(new Error(MIME_ERROR), false);
  }

  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return cb(new Error(EXT_ERROR), false);
  }

  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_SIZE,
    files: 1,
  },
});

/**
 * Express middleware that handles a single optional attachment upload
 * with field name 'attachment'.
 *
 * Accepts: PDF, PNG, JPG, JPEG.
 * On success, attaches `req.file` with the uploaded buffer.
 * If no file is provided, `req.file` is undefined (normal ticket creation).
 */
export function uploadTicketAttachment(req, res, next) {
  const handler = upload.single('attachment');

  handler(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          error: { message: 'File size exceeds the 10 MB limit' },
        });
      }
      if (err.message === MIME_ERROR || err.message === EXT_ERROR) {
        return res.status(400).json({
          success: false,
          error: { message: MIME_ERROR },
        });
      }
      return res.status(400).json({
        success: false,
        error: { message: err.message || 'File upload failed' },
      });
    }
    next();
  });
}

export const MAX_ATTACHMENT_SIZE = MAX_SIZE;
