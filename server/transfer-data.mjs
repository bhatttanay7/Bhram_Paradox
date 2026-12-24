import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

function poolFor(connectionString) {
  if (!connectionString) return null;
  const requiresSsl = /(?:sslmode=require|ssl=true)/i.test(connectionString)
    || process.env.PGSSLMODE === "require"
    || process.env.NODE_ENV === "production";
  return new Pool({
    connectionString,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined
  });
}

const sourceUrl = process.env.SOURCE_DATABASE_URL;
const targetUrl = process.env.DATABASE_URL;

if (!sourceUrl || !targetUrl) {
  throw new Error("Set SOURCE_DATABASE_URL and DATABASE_URL before transferring data.");
}
if (sourceUrl === targetUrl) {
  throw new Error("SOURCE_DATABASE_URL and DATABASE_URL must point to different databases.");
}
if (process.env.ALLOW_DATABASE_TRANSFER !== "true") {
  throw new Error("Set ALLOW_DATABASE_TRANSFER=true to replace target data with source data.");
}

const source = poolFor(sourceUrl);
const target = poolFor(targetUrl);

async function copyData() {
  await target.query("SELECT 1");

  const [users, suggestions, favorites] = await Promise.all([
    source.query("SELECT id, full_name, email, username, password_hash FROM users ORDER BY id"),
    source.query("SELECT id, name, email, message, created_at FROM suggestions ORDER BY id"),
    source.query("SELECT user_id, content_type, content_id, created_at FROM favorites ORDER BY created_at")
  ]);

  const client = await target.connect();
  try {
    await client.query("BEGIN");
    await client.query("TRUNCATE TABLE favorites, suggestions, users RESTART IDENTITY CASCADE");

    for (const user of users.rows) {
      await client.query(
        `INSERT INTO users (id, full_name, email, username, password_hash)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.id, user.full_name, user.email, user.username, user.password_hash]
      );
    }

    for (const suggestion of suggestions.rows) {
      await client.query(
        `INSERT INTO suggestions (id, name, email, message, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [suggestion.id, suggestion.name, suggestion.email, suggestion.message, suggestion.created_at]
      );
    }

    for (const favorite of favorites.rows) {
      await client.query(
        `INSERT INTO favorites (user_id, content_type, content_id, created_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING`,
        [favorite.user_id, favorite.content_type, favorite.content_id, favorite.created_at]
      );
    }

    await client.query(
      "SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM users"
    );
    await client.query(
      "SELECT setval(pg_get_serial_sequence('suggestions', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM suggestions"
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  console.log(
    `Transferred ${users.rows.length} users, ${suggestions.rows.length} suggestions, and ${favorites.rows.length} favorites.`
  );
}

try {
  await copyData();
} catch (error) {
  console.error("Database transfer failed:", error.message);
  process.exitCode = 1;
} finally {
  await source.end();
  await target.end();
}
