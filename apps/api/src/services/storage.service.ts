import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { AppError } from '../utils/appError.js';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_FILES_PER_SUBMISSION = 5;

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.zip',
  '.txt',
  '.md',
  '.png',
  '.jpg',
  '.jpeg',
  '.csv',
  '.json',
]);

const ALLOWED_MIMES_BY_EXT: Record<string, Set<string>> = {
  '.pdf': new Set(['application/pdf']),
  '.zip': new Set(['application/zip', 'application/x-zip-compressed', 'application/octet-stream']),
  '.png': new Set(['image/png']),
  '.jpg': new Set(['image/jpeg']),
  '.jpeg': new Set(['image/jpeg']),
  '.txt': new Set(['text/plain', 'application/octet-stream']),
  '.md': new Set(['text/markdown', 'text/plain', 'application/octet-stream']),
  '.csv': new Set(['text/csv', 'application/vnd.ms-excel', 'text/plain']),
  '.json': new Set(['application/json', 'text/json', 'text/plain']),
};

function validateFileContent(ext: string, mimetype: string, buffer: Buffer): void {
  const allowedMimes = ALLOWED_MIMES_BY_EXT[ext];
  if (allowedMimes && mimetype && !allowedMimes.has(mimetype.toLowerCase())) {
    throw new AppError(
      400,
      `MIME type "${mimetype}" does not match file extension "${ext}"`,
      'INVALID_MIME_TYPE',
    );
  }

  if (ext === '.pdf') {
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new AppError(400, 'Invalid PDF file signature', 'INVALID_FILE_CONTENT');
    }
  } else if (ext === '.png') {
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (!buffer.subarray(0, 8).equals(pngSig)) {
      throw new AppError(400, 'Invalid PNG file signature', 'INVALID_FILE_CONTENT');
    }
  } else if (ext === '.jpg' || ext === '.jpeg') {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      throw new AppError(400, 'Invalid JPEG file signature', 'INVALID_FILE_CONTENT');
    }
  } else if (ext === '.zip') {
    const isZip =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07);
    if (!isZip) {
      throw new AppError(400, 'Invalid ZIP archive signature', 'INVALID_FILE_CONTENT');
    }
  } else if (ext === '.json') {
    try {
      JSON.parse(buffer.toString('utf8'));
    } catch {
      throw new AppError(400, 'Invalid JSON file content', 'INVALID_FILE_CONTENT');
    }
  } else if (ext === '.txt' || ext === '.md' || ext === '.csv') {
    if (buffer.includes(0x00)) {
      throw new AppError(
        400,
        'Binary content is not allowed in text files',
        'INVALID_FILE_CONTENT',
      );
    }
  }
}

export interface StoredFileResult {
  fileName: string;
  storageKey: string;
  fileType: string;
  fileSize: number;
}

export interface StorageProvider {
  saveFile(file: Express.Multer.File): Promise<StoredFileResult>;
  resolveFilePath(storageKey: string): string;
  deleteFile(storageKey: string): Promise<void>;
}

const STORAGE_ROOT = path.resolve(process.cwd(), 'storage', 'submissions');

class LocalDiskStorageProvider implements StorageProvider {
  async saveFile(file: Express.Multer.File): Promise<StoredFileResult> {
    const safeOriginalName = path.basename(file.originalname).replace(/[^\w.\- ()]/g, '_');
    const ext = path.extname(safeOriginalName).toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new AppError(
        400,
        `File type "${ext || 'unknown'}" is not allowed. Allowed: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}`,
        'INVALID_FILE_TYPE',
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new AppError(400, 'File size exceeds 10 MB limit', 'FILE_TOO_LARGE');
    }

    validateFileContent(ext, file.mimetype, file.buffer);

    await fs.mkdir(STORAGE_ROOT, { recursive: true });
    const storageKey = `${crypto.randomUUID()}${ext}`;
    const targetPath = this.resolveFilePath(storageKey);

    await fs.writeFile(targetPath, file.buffer);

    return {
      fileName: safeOriginalName,
      storageKey,
      fileType: file.mimetype || 'application/octet-stream',
      fileSize: file.size,
    };
  }

  resolveFilePath(storageKey: string): string {
    const cleanKey = path.basename(storageKey);
    const resolved = path.resolve(STORAGE_ROOT, cleanKey);
    if (!resolved.startsWith(STORAGE_ROOT + path.sep)) {
      throw new AppError(400, 'Invalid storage key', 'INVALID_STORAGE_KEY');
    }
    return resolved;
  }

  async deleteFile(storageKey: string): Promise<void> {
    const targetPath = this.resolveFilePath(storageKey);
    await fs.rm(targetPath, { force: true });
  }
}

export const storageService: StorageProvider = new LocalDiskStorageProvider();

export const submissionUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: MAX_FILES_PER_SUBMISSION,
  },
  fileFilter(_req, file, callback) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      callback(
        new AppError(400, `File type "${ext || 'unknown'}" is not allowed`, 'INVALID_FILE_TYPE'),
      );
      return;
    }
    callback(null, true);
  },
}).array('files', MAX_FILES_PER_SUBMISSION);
