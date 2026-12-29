// For drizzle-kit, which runs outside Next.js and so reads .env.local itself. Migrations go past the pooler when they can:
// they need one connection from start to end.

import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

const migrationUrl = process.env.POSTGRES_URL_NON_POOLING ?? process.env.DATABASE_URL;

if (!migrationUrl) {
  throw new Error("Set POSTGRES_URL_NON_POOLING (preferred) or DATABASE_URL in .env.local before running drizzle-kit.");
}

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: migrationUrl },
  strict: true,
  verbose: true,
});
