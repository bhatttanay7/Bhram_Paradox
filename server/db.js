import pg from "pg";

const { Pool } = pg;

export function createPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required. Copy .env.example to .env and configure your local PostgreSQL connection.");
  }

  const connectionString = process.env.DATABASE_URL;
  const requiresSsl = /(?:sslmode=require|ssl=true)/i.test(connectionString)
    || process.env.PGSSLMODE === "require"
    || process.env.NODE_ENV === "production";

  return new Pool({
    connectionString,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined
  });
}
