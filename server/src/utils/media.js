import mongoose from 'mongoose';
import { Media } from '../models/Media.js';

const LOCAL_MEDIA_PATH_RE = /^\/api\/media\/([a-f0-9]{24})$/i;

/**
 * Validates that an external image URL uses https:// and parses cleanly.
 */
export function validateHttpsUrl(rawUrl, fieldLabel = 'Image URL') {
  const value = String(rawUrl || '').trim();
  if (!value) return '';

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    const err = new Error(`${fieldLabel} must be a valid https:// URL`);
    err.status = 400;
    throw err;
  }

  if (parsed.protocol !== 'https:') {
    const err = new Error(`${fieldLabel} must start with https://`);
    err.status = 400;
    throw err;
  }

  return parsed.toString();
}

/**
 * Validates either an external https:// URL or an internal /api/media/<objectId> path.
 */
export function validateMediaOrHttpsUrl(rawUrl, fieldLabel = 'Gallery image URL') {
  const value = String(rawUrl || '').trim();
  if (!value) return '';

  if (LOCAL_MEDIA_PATH_RE.test(value)) {
    return value;
  }

  return validateHttpsUrl(value, fieldLabel);
}

/**
 * Extracts ObjectIds referenced by local /api/media/<objectId> URLs.
 */
export function extractMediaIdsFromUrls(urls = []) {
  const ids = [];
  for (const url of urls) {
    const match = LOCAL_MEDIA_PATH_RE.exec(String(url || '').trim());
    if (match && mongoose.isValidObjectId(match[1])) {
      ids.push(match[1]);
    }
  }
  return ids;
}

/**
 * Saves an uploaded multer memory file into the Media collection.
 */
export async function saveUploadedMedia(file) {
  const media = await Media.create({
    data: file.buffer,
    contentType: file.mimetype,
    size: file.size,
  });
  return {
    mediaId: media._id,
    url: `/api/media/${media._id}`,
  };
}

/**
 * Best-effort cleanup of an orphaned or replaced Media document.
 */
export async function deleteMediaSafely(mediaId) {
  if (!mediaId) return;
  try {
    await Media.findByIdAndDelete(mediaId);
  } catch (err) {
    console.warn(`[Media] Cleanup warning for ${mediaId}: ${err.message}`);
  }
}

/**
 * Escapes regex metacharacters so user search queries cannot crash $regex.
 */
export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
