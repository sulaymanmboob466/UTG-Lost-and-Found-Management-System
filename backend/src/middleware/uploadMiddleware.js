import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ITEM_UPLOADS_DIR = path.resolve(__dirname, '../../uploads/items');
export const MAX_IMAGE_SIZE_BYTES = 3 * 1024 * 1024;
export const MAX_IMAGE_COUNT = 3;

const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

/**
 * Detects image type from binary magic bytes rather than trusting headers or filenames.
 */
export function detectImageMimeType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: MAX_IMAGE_COUNT,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME_TO_EXT[file.mimetype] || !ALLOWED_EXTENSIONS.has(ext)) {
      const error = new Error('Only JPEG, PNG, and WebP images are allowed');
      error.statusCode = 400;
      return cb(error);
    }
    return cb(null, true);
  },
}).array('images', MAX_IMAGE_COUNT);

/**
 * Removes saved image files safely (used on validation failure or item deletion).
 */
export async function removeUploadedFiles(images = []) {
  await Promise.all(
    images.map(async (img) => {
      const safeName = path.basename(img?.filename || '');
      if (!safeName) return;
      try {
        await fs.unlink(path.join(ITEM_UPLOADS_DIR, safeName));
      } catch {
        // Ignore missing files during cleanup
      }
    })
  );
}

/**
 * Parses up to 3 item images (max 3MB each), validates content magic bytes,
 * and saves verified images with randomized filenames outside src/.
 */
export function uploadItemImages(req, res, next) {
  multerUpload(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ message: 'Each image must be 3MB or smaller' });
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({
            message: `You can upload at most ${MAX_IMAGE_COUNT} images in the "images" field`,
          });
        }
        return res.status(400).json({ message: err.message });
      }
      return res.status(err.statusCode || 400).json({ message: err.message });
    }

    const files = req.files || [];
    if (!files.length) {
      req.uploadedImages = [];
      return next();
    }

    const validatedFiles = [];
    for (const file of files) {
      const detectedMime = detectImageMimeType(file.buffer);
      if (!detectedMime || detectedMime !== file.mimetype) {
        return res.status(400).json({
          message: 'Uploaded file content does not match a valid JPEG, PNG, or WebP image',
        });
      }
      validatedFiles.push({
        buffer: file.buffer,
        mimeType: detectedMime,
        ext: ALLOWED_MIME_TO_EXT[detectedMime],
        size: file.size,
      });
    }

    const savedImages = [];
    try {
      await fs.mkdir(ITEM_UPLOADS_DIR, { recursive: true });
      for (const item of validatedFiles) {
        const filename = `${crypto.randomUUID()}${item.ext}`;
        await fs.writeFile(path.join(ITEM_UPLOADS_DIR, filename), item.buffer);
        savedImages.push({
          url: `/uploads/items/${filename}`,
          filename,
          mimeType: item.mimeType,
          size: item.size,
        });
      }
      req.uploadedImages = savedImages;
      return next();
    } catch (writeError) {
      await removeUploadedFiles(savedImages);
      return next(writeError);
    }
  });
}
