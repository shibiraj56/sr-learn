import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';
import { getR2BucketName, getR2Client, streamToBuffer } from './r2Client.js';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_FILES_PER_SUBMISSION = 5;
export const PRESIGNED_UPLOAD_EXPIRY_SECONDS = 300; // 5 minutes
export const PRESIGNED_DOWNLOAD_EXPIRY_SECONDS = 120; // 2 minutes

export const ALLOWED_EXTENSIONS = new Set([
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

export const ALLOWED_MIMES_BY_EXT: Record<string, Set<string>> = {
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

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[^\w.\- ()]/g, '_').trim();
  return base || 'file';
}

export function buildSafeContentDisposition(fileName: string): string {
  const safe = sanitizeFileName(fileName).replace(/"/g, '');
  return `attachment; filename="${safe}"`;
}

export function validateSubmissionFileSpec(
  fileName: string,
  mimetype: string,
  fileSize: number,
): { safeFileName: string; ext: string; normalizedMime: string } {
  const safeFileName = sanitizeFileName(fileName);
  const ext = path.extname(safeFileName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new AppError(
      400,
      `File type "${ext || 'unknown'}" is not allowed. Allowed: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}`,
      'INVALID_FILE_TYPE',
    );
  }

  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    throw new AppError(400, 'File size must be greater than 0 bytes', 'INVALID_FILE_SIZE');
  }

  if (fileSize > MAX_UPLOAD_BYTES) {
    throw new AppError(400, 'File size exceeds 10 MB limit', 'FILE_TOO_LARGE');
  }

  const normalizedMime = (mimetype || '').trim().toLowerCase();
  const allowedMimes = ALLOWED_MIMES_BY_EXT[ext];
  if (allowedMimes && normalizedMime && !allowedMimes.has(normalizedMime)) {
    throw new AppError(
      400,
      `MIME type "${mimetype}" does not match file extension "${ext}"`,
      'INVALID_MIME_TYPE',
    );
  }

  return {
    safeFileName,
    ext,
    normalizedMime: normalizedMime || 'application/octet-stream',
  };
}

export function validateFileContent(ext: string, mimetype: string, buffer: Buffer): void {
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

export interface ObjectMetadata {
  size: number;
  contentType: string;
}

export interface StorageProvider {
  readonly providerName: 'local' | 'r2';
  saveFile(file: Express.Multer.File): Promise<StoredFileResult>;
  resolveFilePath(storageKey: string): string;
  readFile(storageKey: string): Promise<Buffer>;
  deleteFile(storageKey: string): Promise<void>;
  createPresignedUploadUrl(params: {
    objectKey: string;
    contentType: string;
    contentLength: number;
    expiresInSeconds?: number;
  }): Promise<string>;
  headObject(objectKey: string): Promise<ObjectMetadata | null>;
  readObjectRange(objectKey: string, start: number, end: number): Promise<Buffer>;
  createPresignedDownloadUrl(params: {
    objectKey: string;
    fileName: string;
    contentType?: string;
    expiresInSeconds?: number;
  }): Promise<string>;
}

const STORAGE_ROOT = path.resolve(process.cwd(), 'storage', 'submissions');

function isValidR2ObjectKey(storageKey: string): boolean {
  return (
    Boolean(storageKey) &&
    !storageKey.startsWith('/') &&
    !storageKey.includes('..') &&
    !storageKey.includes('\\')
  );
}

class LocalDiskStorageProvider implements StorageProvider {
  readonly providerName = 'local' as const;

  async saveFile(file: Express.Multer.File): Promise<StoredFileResult> {
    const { safeFileName, ext, normalizedMime } = validateSubmissionFileSpec(
      file.originalname,
      file.mimetype,
      file.size,
    );

    validateFileContent(ext, normalizedMime, file.buffer);

    await fs.mkdir(STORAGE_ROOT, { recursive: true });
    const storageKey = `${crypto.randomUUID()}${ext}`;
    const targetPath = this.resolveFilePath(storageKey);

    await fs.writeFile(targetPath, file.buffer);

    return {
      fileName: safeFileName,
      storageKey,
      fileType: normalizedMime,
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

  async readFile(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveFilePath(storageKey);
    try {
      return await fs.readFile(targetPath);
    } catch {
      throw new AppError(404, 'File not found on storage', 'FILE_NOT_FOUND');
    }
  }

  async deleteFile(storageKey: string): Promise<void> {
    const targetPath = this.resolveFilePath(storageKey);
    await fs.rm(targetPath, { force: true });
  }

  async createPresignedUploadUrl(): Promise<string> {
    throw new AppError(
      400,
      'Direct-to-R2 presigned uploads are only available when STORAGE_PROVIDER=r2',
      'PRESIGNED_UPLOAD_UNSUPPORTED',
    );
  }

  async headObject(objectKey: string): Promise<ObjectMetadata | null> {
    const targetPath = this.resolveFilePath(objectKey);
    try {
      const stat = await fs.stat(targetPath);
      return {
        size: stat.size,
        contentType: 'application/octet-stream',
      };
    } catch {
      return null;
    }
  }

  async readObjectRange(objectKey: string, start: number, end: number): Promise<Buffer> {
    const buf = await this.readFile(objectKey);
    return buf.subarray(start, end + 1);
  }

  async createPresignedDownloadUrl(): Promise<string> {
    throw new AppError(
      400,
      'Presigned download URLs are only available when STORAGE_PROVIDER=r2',
      'PRESIGNED_DOWNLOAD_UNSUPPORTED',
    );
  }
}

export class R2StorageProvider implements StorageProvider {
  readonly providerName = 'r2' as const;

  constructor(
    private readonly getClient: () => S3Client = getR2Client,
    private readonly getBucket: () => string = getR2BucketName,
  ) {}

  private assertKey(storageKey: string): string {
    if (!isValidR2ObjectKey(storageKey)) {
      throw new AppError(400, 'Invalid storage key', 'INVALID_STORAGE_KEY');
    }
    return storageKey;
  }

  async saveFile(file: Express.Multer.File): Promise<StoredFileResult> {
    const { safeFileName, ext, normalizedMime } = validateSubmissionFileSpec(
      file.originalname,
      file.mimetype,
      file.size,
    );

    validateFileContent(ext, normalizedMime, file.buffer);

    const storageKey = `submissions/${crypto.randomUUID()}${ext}`;
    await this.getClient().send(
      new PutObjectCommand({
        Bucket: this.getBucket(),
        Key: storageKey,
        Body: file.buffer,
        ContentType: normalizedMime,
        ContentLength: file.size,
      }),
    );

    return {
      fileName: safeFileName,
      storageKey,
      fileType: normalizedMime,
      fileSize: file.size,
    };
  }

  resolveFilePath(storageKey: string): string {
    return this.assertKey(storageKey);
  }

  async readFile(storageKey: string): Promise<Buffer> {
    const key = this.assertKey(storageKey);
    try {
      const response = await this.getClient().send(
        new GetObjectCommand({
          Bucket: this.getBucket(),
          Key: key,
        }),
      );
      return await streamToBuffer(response.Body);
    } catch {
      throw new AppError(404, 'File not found on storage', 'FILE_NOT_FOUND');
    }
  }

  async deleteFile(storageKey: string): Promise<void> {
    const key = this.assertKey(storageKey);
    await this.getClient().send(
      new DeleteObjectCommand({
        Bucket: this.getBucket(),
        Key: key,
      }),
    );
  }

  async createPresignedUploadUrl(params: {
    objectKey: string;
    contentType: string;
    contentLength: number;
    expiresInSeconds?: number;
  }): Promise<string> {
    const key = this.assertKey(params.objectKey);
    const command = new PutObjectCommand({
      Bucket: this.getBucket(),
      Key: key,
      ContentType: params.contentType,
      ContentLength: params.contentLength,
    });
    return getSignedUrl(this.getClient(), command, {
      expiresIn: params.expiresInSeconds ?? PRESIGNED_UPLOAD_EXPIRY_SECONDS,
    });
  }

  async headObject(objectKey: string): Promise<ObjectMetadata | null> {
    const key = this.assertKey(objectKey);
    try {
      const head = await this.getClient().send(
        new HeadObjectCommand({
          Bucket: this.getBucket(),
          Key: key,
        }),
      );
      return {
        size: Number(head.ContentLength ?? 0),
        contentType: (head.ContentType ?? 'application/octet-stream').toLowerCase(),
      };
    } catch {
      return null;
    }
  }

  async readObjectRange(objectKey: string, start: number, end: number): Promise<Buffer> {
    const key = this.assertKey(objectKey);
    try {
      const response = await this.getClient().send(
        new GetObjectCommand({
          Bucket: this.getBucket(),
          Key: key,
          Range: `bytes=${start}-${end}`,
        }),
      );
      return await streamToBuffer(response.Body);
    } catch {
      throw new AppError(404, 'File not found on storage', 'FILE_NOT_FOUND');
    }
  }

  async createPresignedDownloadUrl(params: {
    objectKey: string;
    fileName: string;
    contentType?: string;
    expiresInSeconds?: number;
  }): Promise<string> {
    const key = this.assertKey(params.objectKey);
    const command = new GetObjectCommand({
      Bucket: this.getBucket(),
      Key: key,
      ResponseContentDisposition: buildSafeContentDisposition(params.fileName),
      ...(params.contentType ? { ResponseContentType: params.contentType } : {}),
    });
    return getSignedUrl(this.getClient(), command, {
      expiresIn: params.expiresInSeconds ?? PRESIGNED_DOWNLOAD_EXPIRY_SECONDS,
    });
  }
}

const defaultStorageProvider: StorageProvider =
  env.STORAGE_PROVIDER === 'r2' ? new R2StorageProvider() : new LocalDiskStorageProvider();

let activeStorageProvider: StorageProvider = defaultStorageProvider;

export function getStorageService(): StorageProvider {
  return activeStorageProvider;
}

export function setSubmissionStorageProviderForTests(provider?: StorageProvider): void {
  activeStorageProvider = provider ?? defaultStorageProvider;
}

export const storageService: StorageProvider = new Proxy({} as StorageProvider, {
  get(_target, prop) {
    const value = Reflect.get(activeStorageProvider, prop, activeStorageProvider);
    return typeof value === 'function' ? value.bind(activeStorageProvider) : value;
  },
});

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
