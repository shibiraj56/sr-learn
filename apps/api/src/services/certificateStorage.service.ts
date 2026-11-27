import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';
import { getR2BucketName, getR2Client, streamToBuffer } from './r2Client.js';
import { buildSafeContentDisposition, PRESIGNED_DOWNLOAD_EXPIRY_SECONDS } from './storage.service.js';

export interface CertificateStorageProvider {
  readonly providerName: 'local' | 'r2';
  savePdf(storageKey: string, buffer: Buffer): Promise<void>;
  resolvePdfPath(storageKey: string): string;
  readPdf(storageKey: string): Promise<Buffer>;
  deletePdf(storageKey: string): Promise<void>;
  createPresignedDownloadUrl(
    storageKey: string,
    fileName: string,
    expiresInSeconds?: number,
  ): Promise<string>;
}

const CERT_STORAGE_ROOT = path.resolve(process.cwd(), 'storage', 'certificates');

function normalizeCertificateKey(storageKey: string): string {
  const cleanKey = path.basename(storageKey);
  if (!cleanKey.endsWith('.pdf') || storageKey.includes('..') || storageKey.includes('\\')) {
    throw new AppError(400, 'Invalid certificate storage key', 'INVALID_STORAGE_KEY');
  }
  return cleanKey;
}

class LocalDiskCertificateStorageProvider implements CertificateStorageProvider {
  readonly providerName = 'local' as const;

  resolvePdfPath(storageKey: string): string {
    const cleanKey = normalizeCertificateKey(storageKey);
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

  async createPresignedDownloadUrl(): Promise<string> {
    throw new AppError(
      400,
      'Presigned certificate URLs are only available when STORAGE_PROVIDER=r2',
      'PRESIGNED_DOWNLOAD_UNSUPPORTED',
    );
  }
}

export class R2CertificateStorageProvider implements CertificateStorageProvider {
  readonly providerName = 'r2' as const;

  constructor(
    private readonly getClient: () => S3Client = getR2Client,
    private readonly getBucket: () => string = getR2BucketName,
  ) {}

  private toR2Key(storageKey: string): string {
    const cleanKey = normalizeCertificateKey(storageKey);
    return `certificates/${cleanKey}`;
  }

  resolvePdfPath(storageKey: string): string {
    return this.toR2Key(storageKey);
  }

  async savePdf(storageKey: string, buffer: Buffer): Promise<void> {
    await this.getClient().send(
      new PutObjectCommand({
        Bucket: this.getBucket(),
        Key: this.toR2Key(storageKey),
        Body: buffer,
        ContentType: 'application/pdf',
        ContentLength: buffer.length,
      }),
    );
  }

  async readPdf(storageKey: string): Promise<Buffer> {
    try {
      const response = await this.getClient().send(
        new GetObjectCommand({
          Bucket: this.getBucket(),
          Key: this.toR2Key(storageKey),
        }),
      );
      return await streamToBuffer(response.Body);
    } catch {
      throw new AppError(404, 'Certificate PDF file not found on storage', 'FILE_NOT_FOUND');
    }
  }

  async deletePdf(storageKey: string): Promise<void> {
    await this.getClient().send(
      new DeleteObjectCommand({
        Bucket: this.getBucket(),
        Key: this.toR2Key(storageKey),
      }),
    );
  }

  async createPresignedDownloadUrl(
    storageKey: string,
    fileName: string,
    expiresInSeconds = PRESIGNED_DOWNLOAD_EXPIRY_SECONDS,
  ): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.getBucket(),
      Key: this.toR2Key(storageKey),
      ResponseContentDisposition: buildSafeContentDisposition(fileName),
      ResponseContentType: 'application/pdf',
    });
    return getSignedUrl(this.getClient(), command, { expiresIn: expiresInSeconds });
  }
}

const defaultCertificateStorageProvider: CertificateStorageProvider =
  env.STORAGE_PROVIDER === 'r2'
    ? new R2CertificateStorageProvider()
    : new LocalDiskCertificateStorageProvider();

let activeCertificateStorageProvider: CertificateStorageProvider = defaultCertificateStorageProvider;

export function setCertificateStorageProviderForTests(provider?: CertificateStorageProvider): void {
  activeCertificateStorageProvider = provider ?? defaultCertificateStorageProvider;
}

export const certificateStorageService: CertificateStorageProvider = new Proxy(
  {} as CertificateStorageProvider,
  {
    get(_target, prop) {
      const value = Reflect.get(
        activeCertificateStorageProvider,
        prop,
        activeCertificateStorageProvider,
      );
      return typeof value === 'function' ? value.bind(activeCertificateStorageProvider) : value;
    },
  },
);
