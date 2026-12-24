import "dotenv/config";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import bcrypt from "bcryptjs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createPool } from "./db.js";
import { verifyPassword } from "./passwords.js";

const app = Fastify({ logger: true });
const pool = createPool();
const isProduction = process.env.NODE_ENV === "production";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be set to a random value at least 32 characters long.");
}

await app.register(helmet, {
  contentSecurityPolicy: false
});
await app.register(cookie);
await app.register(jwt, {
  secret: process.env.JWT_SECRET,
  cookie: { cookieName: "bp_session", signed: false },
  sign: { expiresIn: "7d" }
});
await app.register(rateLimit, { global: false });

app.decorate("authenticate", async (request, reply) => {
  try {
    await request.jwtVerify();
  } catch {
    return reply.code(401).send({ error: "Please sign in to continue." });
  }
});

app.get("/api/health", async () => {
  await pool.query("SELECT 1");
  return { status: "ok", database: "connected" };
});

app.post("/api/suggestions", {
  config: { rateLimit: { max: 5, timeWindow: "1 hour" } },
  schema: {
    body: {
      type: "object",
      additionalProperties: false,
      required: ["name", "email", "message"],
      properties: {
        name: { type: "string", minLength: 2, maxLength: 100 },
        email: { type: "string", format: "email", maxLength: 254 },
        message: { type: "string", minLength: 10, maxLength: 2000 }
      }
    }
  }
}, async (request, reply) => {
  const { name, email, message } = request.body;
  await pool.query(
    "INSERT INTO suggestions (name, email, message) VALUES ($1, $2, $3)",
    [name.trim(), email.trim().toLowerCase(), message.trim()]
  );
  return reply.code(201).send({ message: "Suggestion received. Thank you." });
});

app.post("/api/auth/register", {
  config: { rateLimit: { max: 5, timeWindow: "15 minutes" } },
  schema: {
    body: {
      type: "object",
      additionalProperties: false,
      required: ["fullName", "email", "username", "password"],
      properties: {
        fullName: { type: "string", minLength: 2, maxLength: 100 },
        email: { type: "string", format: "email", maxLength: 254 },
        username: { type: "string", minLength: 3, maxLength: 24, pattern: "^[A-Za-z0-9_]+$" },
        password: { type: "string", minLength: 10, maxLength: 128 }
      }
    }
  }
}, async (request, reply) => {
  const { fullName, email, username, password } = request.body;
  const normalizedFullName = fullName.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUsername = username.trim().toLowerCase();

  if (normalizedFullName.replace(/\s/g, "").length < 2) {
    return reply.code(400).send({ error: "Name must contain at least two letters or characters." });
  }
  if (!/^[A-Za-z0-9_]{3,24}$/.test(normalizedUsername)) {
    return reply.code(400).send({ error: "Username must contain 3–24 letters, numbers, or underscores." });
  }
  const passwordHash = await bcrypt.hash(password, 12);
  let result;
  try {
    result = await pool.query(
      `INSERT INTO users (full_name, email, username, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, full_name, email, username`,
      [normalizedFullName, normalizedEmail, normalizedUsername, passwordHash]
    );
  } catch (error) {
    if (error.code === "23505") {
      return reply.code(409).send({ error: "That email or username is already in use." });
    }
    throw error;
  }
  const user = result.rows[0];
  const token = app.jwt.sign({ sub: String(user.id), name: user.full_name, email: user.email, username: user.username });
  reply.setCookie("bp_session", token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7
  });
  return reply.code(201).send({
    user: { id: user.id, fullName: user.full_name, email: user.email, username: user.username }
  });
});

app.post("/api/auth/login", {
  config: { rateLimit: { max: 8, timeWindow: "15 minutes" } },
  schema: {
    body: {
      type: "object",
      additionalProperties: false,
      required: ["email", "password"],
      properties: {
        email: { type: "string", minLength: 3, maxLength: 254 },
        password: { type: "string", minLength: 1, maxLength: 128 }
      }
    }
  }
}, async (request, reply) => {
  const { email, password } = request.body;
  const result = await pool.query(
    `SELECT id, full_name, email, username, password_hash
     FROM users WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1)`,
    [email.trim().toLowerCase()]
  );
  const user = result.rows[0];
  const verification = user ? await verifyPassword(password, user.password_hash) : { valid: false, needsUpgrade: false };
  if (!verification.valid) {
    return reply.code(401).send({ error: "Email or password is incorrect." });
  }

  if (verification.needsUpgrade) {
    const upgradedHash = await bcrypt.hash(password, 12);
    await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2", [upgradedHash, user.id]);
  }

  const token = app.jwt.sign({ sub: String(user.id), name: user.full_name, email: user.email, username: user.username });
  reply.setCookie("bp_session", token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7
  });
  return { user: { id: user.id, fullName: user.full_name, email: user.email, username: user.username } };
});

app.post("/api/auth/logout", async (_request, reply) => {
  reply.clearCookie("bp_session", { path: "/" });
  return { message: "Signed out." };
});

app.get("/api/auth/me", async (request) => {
  try {
    await request.jwtVerify();
  } catch {
    return { user: null };
  }

  const result = await pool.query(
    "SELECT id, full_name, email, username FROM users WHERE id = $1",
    [request.user.sub]
  );
  const user = result.rows[0];
  if (!user) return { user: null };
  return {
    user: { id: user.id, fullName: user.full_name, email: user.email, username: user.username }
  };
});

app.post("/api/auth/password", {
  preHandler: app.authenticate,
  config: { rateLimit: { max: 5, timeWindow: "15 minutes" } },
  schema: {
    body: {
      type: "object",
      additionalProperties: false,
      required: ["currentPassword", "newPassword"],
      properties: {
        currentPassword: { type: "string", minLength: 1, maxLength: 128 },
        newPassword: { type: "string", minLength: 10, maxLength: 128 }
      }
    }
  }
}, async (request, reply) => {
  const result = await pool.query(
    "SELECT password_hash FROM users WHERE id = $1",
    [request.user.sub]
  );
  const user = result.rows[0];
  if (!user || !(await verifyPassword(request.body.currentPassword, user.password_hash)).valid) {
    return reply.code(400).send({ error: "Current password is incorrect." });
  }
  const passwordHash = await bcrypt.hash(request.body.newPassword, 12);
  await pool.query(
    "UPDATE users SET password_hash = $1 WHERE id = $2",
    [passwordHash, request.user.sub]
  );
  return { message: "Password changed successfully." };
});

app.get("/api/favorites/counts", async () => {
  const result = await pool.query(
    `SELECT content_type, content_id, COUNT(*)::int AS count
     FROM favorites
     GROUP BY content_type, content_id`
  );
  return {
    counts: result.rows,
    total: result.rows.reduce((sum, favorite) => sum + favorite.count, 0)
  };
});

app.get("/api/favorites", { preHandler: app.authenticate }, async (request) => {
  const result = await pool.query(
    "SELECT content_type, content_id, created_at FROM favorites WHERE user_id = $1 ORDER BY created_at DESC",
    [request.user.sub]
  );
  return { favorites: result.rows };
});

app.post("/api/favorites", {
  preHandler: app.authenticate,
  schema: {
    body: {
      type: "object",
      additionalProperties: false,
      required: ["contentType", "contentId"],
      properties: {
        contentType: { type: "string", enum: ["movie", "true-story", "universe", "book", "story", "podcast", "urban-legend"] },
        contentId: { type: "string", minLength: 1, maxLength: 120 }
      }
    }
  }
}, async (request, reply) => {
  const { contentType, contentId } = request.body;
  await pool.query(
    `INSERT INTO favorites (user_id, content_type, content_id)
     VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`,
    [request.user.sub, contentType, contentId]
  );
  return reply.code(201).send({ saved: true });
});

app.delete("/api/favorites/:contentType/:contentId", {
  preHandler: app.authenticate,
  schema: {
    params: {
      type: "object",
      required: ["contentType", "contentId"],
      properties: {
        contentType: { type: "string", enum: ["movie", "true-story", "universe", "book", "story", "podcast", "urban-legend"] },
        contentId: { type: "string", minLength: 1, maxLength: 120 }
      }
    }
  }
}, async (request) => {
  await pool.query(
    "DELETE FROM favorites WHERE user_id = $1 AND content_type = $2 AND content_id = $3",
    [request.user.sub, request.params.contentType, request.params.contentId]
  );
  return { saved: false };
});

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const builtFrontend = resolve(projectRoot, "dist");

if (isProduction) {
  await app.register(fastifyStatic, { root: builtFrontend, prefix: "/" });
  app.setNotFoundHandler((request, reply) => {
    if (request.raw.url.startsWith("/api/")) {
      return reply.code(404).send({ error: "API route not found." });
    }
    return reply.sendFile("index.html");
  });
}

app.addHook("onClose", async () => {
  await pool.end();
});

try {
  await pool.query("SELECT 1");
  const tables = await pool.query(
    "SELECT to_regclass('public.users') AS users, to_regclass('public.suggestions') AS suggestions, to_regclass('public.favorites') AS favorites"
  );
  if (Object.values(tables.rows[0]).some((table) => table === null)) {
    throw new Error("Database tables are missing. Run `npm run db:migrate` and start the server again.");
  }
  const port = Number(process.env.PORT || 3001);
  await app.listen({ port, host: "0.0.0.0" });
} catch (error) {
  app.log.error(error, "Unable to start Bhram Paradox API. Check PostgreSQL and .env settings.");
  await app.close();
  process.exitCode = 1;
}
