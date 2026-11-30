import path from 'path';

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_FILES_PER_MESSAGE = 5;

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

const EXT_TO_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.txt': 'text/plain',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 180) || 'file';
}

export function validateFileMagicBytes(
  buffer: Buffer,
  originalName: string
): { valid: boolean; mimeType?: string; error?: string } {
  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, error: `File type ${ext || 'unknown'} is not allowed.` };
  }

  if (buffer.length === 0) {
    return { valid: false, error: 'Empty files are not allowed.' };
  }

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: 'File exceeds the 25 MB limit.' };
  }

  // PDF: %PDF-
  if (ext === '.pdf') {
    if (buffer.subarray(0, 4).toString('ascii') === '%PDF') {
      return { valid: true, mimeType: EXT_TO_MIME[ext] };
    }
    return { valid: false, error: 'Invalid PDF file signature.' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (ext === '.png') {
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return { valid: true, mimeType: 'image/png' };
    }
    return { valid: false, error: 'Invalid PNG file signature.' };
  }

  // JPG/JPEG: FF D8 FF
  if (ext === '.jpg' || ext === '.jpeg') {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { valid: true, mimeType: 'image/jpeg' };
    }
    return { valid: false, error: 'Invalid JPEG file signature.' };
  }

  // WEBP: RIFF....WEBP
  if (ext === '.webp') {
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { valid: true, mimeType: 'image/webp' };
    }
    return { valid: false, error: 'Invalid WEBP file signature.' };
  }

  // OOXML (.docx, .pptx, .xlsx): PK\x03\x04
  if (ext === '.docx' || ext === '.pptx' || ext === '.xlsx') {
    if (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    ) {
      return { valid: true, mimeType: EXT_TO_MIME[ext] };
    }
    return { valid: false, error: `Invalid ${ext.toUpperCase()} file signature.` };
  }

  // Legacy MS Office (.doc, .ppt, .xls): D0 CF 11 E0 A1 B1 1A E1
  if (ext === '.doc' || ext === '.ppt' || ext === '.xls') {
    if (
      buffer.length >= 4 &&
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0
    ) {
      return { valid: true, mimeType: EXT_TO_MIME[ext] };
    }
    return { valid: false, error: `Invalid ${ext.toUpperCase()} file signature.` };
  }

  // TXT: ensure no null bytes (binary executable guard)
  if (ext === '.txt') {
    const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
    if (sample.includes(0x00)) {
      return { valid: false, error: 'Binary content is not allowed in .txt files.' };
    }
    return { valid: true, mimeType: 'text/plain' };
  }

  return { valid: false, error: 'Unsupported file format.' };
}
