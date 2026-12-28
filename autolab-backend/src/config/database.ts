import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
});

let isConnectedFlag = false;

export function isDatabaseConnected(): boolean {
  return isConnectedFlag;
}

export async function connectDatabase(): Promise<boolean> {
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    isConnectedFlag = true;
    console.log("[PostgreSQL] Connected via Prisma Client");
    return true;
  } catch (error) {
    isConnectedFlag = false;
    console.warn(
      `[PostgreSQL] Connection unavailable (${(error as Error).message}). Update DATABASE_URL in .env and run "npm run db:push" to sync tables. Running in memory fallback mode for now.`
    );
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect().catch(() => undefined);
  isConnectedFlag = false;
}
