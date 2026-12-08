import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

export async function hashPin(pin: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(pin, salt, 32)) as Buffer;
  return `${salt}$${derived.toString("hex")}`;
}

export async function verifyPin(pin: string, stored: string) {
  const [salt, digest, extra] = stored.split("$");
  if (!salt || !digest || extra !== undefined) return false;
  const derived = (await scryptAsync(pin, salt, 32)) as Buffer;
  const expected = Buffer.from(digest, "hex");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(derived, expected);
}
