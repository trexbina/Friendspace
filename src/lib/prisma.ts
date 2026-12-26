import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * On Vercel every running instance opens its own connections, and the direct
 * address (DATABASE_URL) allows only a few in total. The app therefore uses the
 * pooled address; deploys still change tables through DATABASE_URL.
 */
function databaseUrl(): string | undefined {
  const pooled = process.env.DATABASE_URL_POOLED;
  if (!pooled) return process.env.DATABASE_URL;
  const url = new URL(pooled);
  url.searchParams.set("pgbouncer", "true");
  url.searchParams.set("connection_limit", "3");
  url.searchParams.set("pool_timeout", "20");
  return url.toString();
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: databaseUrl(),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
