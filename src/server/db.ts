import "server-only";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "@/generated/prisma/client";

function createClient() {
  const url = process.env.DATABASE_URL ?? "file:./data/events.db";
  return new PrismaClient({ adapter: new PrismaLibSql({ url }) });
}

const globalStore = globalThis as unknown as {
  prisma?: ReturnType<typeof createClient>;
};

// Reused across hot reloads in development.
export const db = (globalStore.prisma ??= createClient());

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}
