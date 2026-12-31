import { promises as fs } from 'node:fs';
import path from 'node:path';
import { prisma } from '../config/db';
import { env } from '../config/env';

export interface ImageStorage {
  save(key: string, data: Buffer): Promise<string>;
  read(storagePath: string): Promise<Buffer>;
}

class LocalImageStorage implements ImageStorage {
  private root = path.resolve(env.IMAGE_STORAGE_PATH);
  async save(key: string, data: Buffer) {
    const safe = key.replace(/[^a-zA-Z0-9._-]/g, '_');
    const day = new Date().toISOString().slice(0, 10);
    const rel = path.join(day, safe);
    const full = path.join(this.root, rel);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
    return rel;
  }
  async read(storagePath: string) {
    const full = path.resolve(this.root, storagePath);
    if (!full.startsWith(this.root)) throw new Error('Invalid storage path');
    return fs.readFile(full);
  }
}
// Serverless disks are wiped, so keep images in the database there (move to object storage as volume grows).
class DbImageStorage implements ImageStorage {
  async save(key: string, data: Buffer) {
    await prisma.storedImage.create({ data: { key, data } });
    return key;
  }
  async read(key: string) {
    const row = await prisma.storedImage.findUniqueOrThrow({ where: { key } });
    return Buffer.from(row.data);
  }
}
export const imageStorage: ImageStorage = process.env.VERCEL ? new DbImageStorage() : new LocalImageStorage();
