import fs from 'node:fs/promises';
import path from 'node:path';
import { AppError } from '../utils/appError.js';

export interface CertificateStorageProvider {
  savePdf(storageKey: string, buffer: Buffer): Promise<void>;
  resolvePdfPath(storageKey: string): string;
  readPdf(storageKey: string): Promise<Buffer>;
  deletePdf(storageKey: string): Promise<void>;
}

const CERT_STORAGE_ROOT = path.resolve(process.cwd(), 'storage', 'certificates');

class LocalDiskCertificateStorageProvider implements CertificateStorageProvider {
  resolvePdfPath(storageKey: string): string {
    const cleanKey = path.basename(storageKey);
    if (!cleanKey.endsWith('.pdf')) {
      throw new AppError(400, 'Invalid certificate storage key', 'INVALID_STORAGE_KEY');
    }
    const resolved = path.resolve(CERT_STORAGE_ROOT, cleanKey);
    if (!resolved.startsWith(CERT_STORAGE_ROOT + path.sep)) {
      throw new AppError(400, 'Invalid certificate storage path', 'INVALID_STORAGE_KEY');
    }
    return resolved;
  }

  async savePdf(storageKey: string, buffer: Buffer): Promise<void> {
    await fs.mkdir(CERT_STORAGE_ROOT, { recursive: true });
    const targetPath = this.resolvePdfPath(storageKey);
    await fs.writeFile(targetPath, buffer);
  }

  async readPdf(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolvePdfPath(storageKey);
    try {
      return await fs.readFile(targetPath);
    } catch {
      throw new AppError(404, 'Certificate PDF file not found on storage', 'FILE_NOT_FOUND');
    }
  }

  async deletePdf(storageKey: string): Promise<void> {
    const targetPath = this.resolvePdfPath(storageKey);
    await fs.rm(targetPath, { force: true });
  }
}

export const certificateStorageService: CertificateStorageProvider =
  new LocalDiskCertificateStorageProvider();
