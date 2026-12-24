import { scrypt as callbackScrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import bcrypt from "bcryptjs";

const scrypt = promisify(callbackScrypt);

export async function verifyPassword(password, passwordHash) {
  if (passwordHash.startsWith("$2")) {
    return { valid: await bcrypt.compare(password, passwordHash), needsUpgrade: false };
  }

  const [algorithm, cost, salt, hash] = passwordHash.split("$");
  if (
    algorithm !== "scrypt" ||
    cost !== "16384" ||
    !/^[a-f0-9]{32,128}$/i.test(salt || "") ||
    !/^[a-f0-9]{64,128}$/i.test(hash || "")
  ) {
    return { valid: false, needsUpgrade: false };
  }

  const expected = Buffer.from(hash, "hex");
  const actual = await scrypt(password, Buffer.from(salt, "hex"), expected.length, { N: 16384, r: 8, p: 1 });
  return { valid: timingSafeEqual(actual, expected), needsUpgrade: true };
}
