"use node";

import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { v } from "convex/values";
import { internalAction } from "./_generated/server";

// Same parameters and "salt:key" format as Lucia's Scrypt, which hashed the existing passwords.
const KEY_LENGTH = 64;
const OPTIONS = { N: 16384, r: 16, p: 1, maxmem: 64 * 1024 * 1024 };

function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, OPTIONS, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}

export const hash = internalAction({
  args: { password: v.string() },
  returns: v.string(),
  handler: async (_ctx, { password }) => {
    const salt = randomBytes(16).toString("hex");
    return `${salt}:${(await deriveKey(password, salt)).toString("hex")}`;
  },
});

export const verify = internalAction({
  args: { password: v.string(), hash: v.string() },
  returns: v.boolean(),
  handler: async (_ctx, args) => {
    const [salt, key, ...rest] = args.hash.split(":");
    if (!salt || !key || rest.length > 0) return false;
    const expected = Buffer.from(key, "hex");
    const actual = await deriveKey(args.password, salt);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  },
});
