import multer from 'multer';
import { env } from '../config/env';
import { badRequest } from '../utils/errors';

// Memory storage: the PDF is parsed and discarded, never written to disk.
export const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const okMime = file.mimetype === 'application/pdf';
    const okExt = file.originalname.toLowerCase().endsWith('.pdf');
    if (!okMime || !okExt) return cb(badRequest('Please upload a PDF file'));
    cb(null, true);
  },
});
