import type { Request, Response } from "express";
import { createApp } from "../src/app";
import { connectDatabase } from "../src/config/database";
import { seedDatabaseIfEmpty } from "../src/seed/seedDatabase";

const app = createApp();
let initPromise: Promise<void> | null = null;

function ensureInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const connected = await connectDatabase();
      if (connected) {
        await seedDatabaseIfEmpty();
      }
    })().catch((err) => {
      console.error("[Serverless Bootstrap Error]", err);
    });
  }
  return initPromise;
}

export default async function handler(req: Request, res: Response) {
  await ensureInitialized();
  return app(req, res);
}
