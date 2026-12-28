import { connectDatabase } from "../config/database";
import { seedDatabaseIfEmpty } from "./seedDatabase";

async function main() {
  const connected = await connectDatabase();
  if (!connected) {
    console.error("Could not connect to MongoDB. Check MONGO_URI in .env");
    process.exit(1);
  }
  await seedDatabaseIfEmpty();
  process.exit(0);
}

main();
