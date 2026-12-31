import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/** Where images live. Swap this for S3 or similar without touching callers. */
export interface FileStorage {
  save(data: Buffer): Promise<string>;
  read(key: string): Promise<Buffer | null>;
  remove(key: string): Promise<void>;
}

const KEY_PATTERN = /^[0-9a-f-]{36}\.webp$/;

export const isStorageKey = (key: string) => KEY_PATTERN.test(key);

export class LocalStorage implements FileStorage {
  constructor(private readonly directory: string) {}

  /** Keys are generated here and re-checked, so they can never name another path. */
  private resolve(key: string): string {
    if (!isStorageKey(key)) throw new Error("Invalid storage key");
    return path.join(this.directory, key);
  }

  async save(data: Buffer): Promise<string> {
    const key = `${randomUUID()}.webp`;
    await mkdir(this.directory, { recursive: true });
    await writeFile(this.resolve(key), data, { flag: "wx" });
    return key;
  }

  async read(key: string): Promise<Buffer | null> {
    if (!isStorageKey(key)) return null;
    try {
      return await readFile(this.resolve(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async remove(key: string): Promise<void> {
    await rm(this.resolve(key), { force: true });
  }
}

export const storage: FileStorage = new LocalStorage(
  path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    process.env.UPLOAD_DIR ?? "./data/uploads",
  ),
);
