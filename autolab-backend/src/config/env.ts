import dotenv from "dotenv";

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/autolab?schema=public",
  jwtSecret:
    process.env.JWT_SECRET || "autolab_admin_jwt_secret_change_in_production",
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  admin: {
    name: process.env.ADMIN_NAME || "Super Admin",
    email: (process.env.ADMIN_EMAIL || "admin@autolab.com.bd")
      .trim()
      .toLowerCase(),
    password: process.env.ADMIN_PASSWORD || "",
  },
};
