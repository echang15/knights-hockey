import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface PhotoStore {
  put(key: string, bytes: Buffer): Promise<void>;
  /** A short-lived URL the browser PUTs a file to directly (recap voiceovers are too big to pass through the API). */
  uploadUrl(key: string, contentType: string, size: number): Promise<string>;
}

/** Photos (and uploaded recap audio) live in their own bucket, served by CloudFront at /photos/*. */
export class S3PhotoStore implements PhotoStore {
  private s3 = new S3Client({});
  constructor(private bucket: string) {}
  async put(key: string, bytes: Buffer) {
    await this.s3.send(new PutObjectCommand({ Bucket: this.bucket, Key: `photos/${key}`, Body: bytes, ContentType: 'image/jpeg', CacheControl: 'public, max-age=31536000, immutable' }));
  }
  uploadUrl(key: string, contentType: string, size: number) {
    // type and exact size are signed: the upload must be that file, no bigger
    return getSignedUrl(this.s3, new PutObjectCommand({ Bucket: this.bucket, Key: `photos/${key}`, ContentType: contentType, ContentLength: size }), { expiresIn: 600 });
  }
}

/** Local dev only: files on disk; uploads go to the local API's /api/local-upload/<key>. */
export class FilePhotoStore implements PhotoStore {
  constructor(public dir: string) {}
  async put(key: string, bytes: Buffer) { await fs.mkdir(this.dir, { recursive: true }); await fs.writeFile(path.join(this.dir, key), bytes); }
  async uploadUrl(key: string) { return `/api/local-upload/${key}`; }
}
