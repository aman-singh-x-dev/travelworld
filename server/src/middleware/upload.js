import multer from 'multer';

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export class InvalidUploadError extends Error {
  constructor(message = 'Image must be JPG, PNG, or WebP under 8 MB') {
    super(message);
    this.name = 'InvalidUploadError';
    this.status = 400;
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      return cb(new InvalidUploadError());
    }
    return cb(null, true);
  },
});

/**
 * Wraps multer.single(fieldName) for optional or required single image uploads.
 */
export function uploadSingle(fieldName) {
  return upload.single(fieldName);
}
