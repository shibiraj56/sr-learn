import { S3Client } from '@aws-sdk/client-s3';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';

let cachedR2Client: S3Client | null = null;

export function getR2Endpoint(): string {
  if (env.R2_ENDPOINT && env.R2_ENDPOINT.trim().length > 0) {
    return env.R2_ENDPOINT.trim();
  }
  if (env.R2_ACCOUNT_ID && env.R2_ACCOUNT_ID.trim().length > 0) {
    return `https://${env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`;
  }
  throw new AppError(500, 'R2 endpoint is not configured', 'STORAGE_CONFIGURATION_ERROR');
}

export function getR2BucketName(): string {
  if (!env.R2_BUCKET_NAME || env.R2_BUCKET_NAME.trim().length === 0) {
    throw new AppError(500, 'R2 bucket is not configured', 'STORAGE_CONFIGURATION_ERROR');
  }
  return env.R2_BUCKET_NAME.trim();
}

export function getR2Client(): S3Client {
  if (cachedR2Client) {
    return cachedR2Client;
  }
  if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) {
    throw new AppError(500, 'R2 credentials are not configured', 'STORAGE_CONFIGURATION_ERROR');
  }

  cachedR2Client = new S3Client({
    region: env.R2_REGION || 'auto',
    endpoint: getR2Endpoint(),
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });

  return cachedR2Client;
}

export async function streamToBuffer(body: unknown): Promise<Buffer> {
  if (!body) {
    return Buffer.alloc(0);
  }
  if (Buffer.isBuffer(body)) {
    return body;
  }
  if (body instanceof Uint8Array) {
    return Buffer.from(body);
  }
  if (
    typeof body === 'object' &&
    body !== null &&
    'transformToByteArray' in body &&
    typeof (body as { transformToByteArray: () => Promise<Uint8Array> }).transformToByteArray ===
      'function'
  ) {
    const bytes = await (
      body as { transformToByteArray: () => Promise<Uint8Array> }
    ).transformToByteArray();
    return Buffer.from(bytes);
  }
  if (typeof body === 'object' && body !== null && Symbol.asyncIterator in body) {
    const chunks: Buffer[] = [];
    for await (const chunk of body as AsyncIterable<Uint8Array | Buffer | string>) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
  throw new AppError(500, 'Unsupported storage response stream', 'STORAGE_READ_ERROR');
}
