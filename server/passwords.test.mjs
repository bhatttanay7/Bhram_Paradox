import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import test from "node:test";
import bcrypt from "bcryptjs";
import { verifyPassword } from "./passwords.js";

test("verifies the existing scrypt hash format and flags it for upgrade", async () => {
  const password = "correct horse battery staple";
  const salt = "15cef22c30f0208439766a352dddd7eb";
  const hash = scryptSync(password, Buffer.from(salt, "hex"), 32, { N: 16384, r: 8, p: 1 }).toString("hex");

  assert.deepEqual(await verifyPassword(password, `scrypt$16384$${salt}$${hash}`), {
    valid: true,
    needsUpgrade: true
  });
  assert.deepEqual(await verifyPassword("incorrect password", `scrypt$16384$${salt}$${hash}`), {
    valid: false,
    needsUpgrade: true
  });
});

test("rejects malformed or unsupported password hashes", async () => {
  assert.deepEqual(await verifyPassword("anything", "scrypt$32768$invalid$hash"), {
    valid: false,
    needsUpgrade: false
  });
});

test("verifies bcrypt hashes without requiring an upgrade", async () => {
  const passwordHash = await bcrypt.hash("valid test password", 4);
  assert.deepEqual(await verifyPassword("valid test password", passwordHash), {
    valid: true,
    needsUpgrade: false
  });
  assert.deepEqual(await verifyPassword("wrong password", passwordHash), {
    valid: false,
    needsUpgrade: false
  });
});
