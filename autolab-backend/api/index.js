"use strict";

const { createApp } = require("../dist/app");
const { connectDatabase } = require("../dist/config/database");
const { seedDatabaseIfEmpty } = require("../dist/seed/seedDatabase");

const app = createApp();
let initPromise = null;

function ensureInitialized() {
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

module.exports = async function handler(req, res) {
  await ensureInitialized();
  return app(req, res);
};
