import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createClient } from "@libsql/client";
import { afterAll } from "vitest";

/** Gives every test file its own migrated database and upload folder. */
const directory = mkdtempSync(path.join(tmpdir(), "events-test-"));
process.env.DATABASE_URL = `file:${path.join(directory, "test.db")}`;
process.env.UPLOAD_DIR = path.join(directory, "uploads");

const migrations = path.resolve("prisma/migrations");
const client = createClient({ url: process.env.DATABASE_URL });
for (const entry of readdirSync(migrations, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  await client.executeMultiple(
    readFileSync(path.join(migrations, entry.name, "migration.sql"), "utf8"),
  );
}
client.close();

afterAll(() => rmSync(directory, { recursive: true, force: true }));
