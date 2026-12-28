import { createApp } from "./app";
import { connectDatabase } from "./config/database";
import { env } from "./config/env";
import { seedDatabaseIfEmpty } from "./seed/seedDatabase";

async function bootstrap() {
  const connected = await connectDatabase();
  if (connected) {
    await seedDatabaseIfEmpty();
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(
      `[Server] AutoLab Express API running at http://localhost:${env.port}`
    );
  });
}

bootstrap();
