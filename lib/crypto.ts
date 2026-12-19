import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for Google refresh tokens (blueprint §4.4). Stored as `v1:<iv>:<tag>:<ciphertext>` (base64).
 * The version prefix lets a future key rotation tell old ciphertexts from new ones.
 */

const VERSION = "v1";
const IV_BYTES = 12; // the GCM standard
const TAG_BYTES = 16;

export class DecryptionError extends Error {
  constructor(message = "Could not decrypt token") {
    super(message);
    this.name = "DecryptionError";
  }
}

function keyFrom(base64Key: string | undefined): Buffer {
  if (!base64Key) throw new Error("TOKEN_ENCRYPTION_KEY is not set (see .env.example).");
  const key = Buffer.from(base64Key, "base64");
  if (key.length !== 32) throw new Error("TOKEN_ENCRYPTION_KEY must be 32 bytes, base64-encoded.");
  return key;
}

export function encrypt(plaintext: string, base64Key = process.env.TOKEN_ENCRYPTION_KEY): string {
  const key = keyFrom(base64Key);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64"), tag.toString("base64"), ciphertext.toString("base64")].join(":");
}

export function decrypt(payload: string, base64Key = process.env.TOKEN_ENCRYPTION_KEY): string {
  const key = keyFrom(base64Key);
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION) throw new DecryptionError("Unknown token format");
  const [, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) throw new DecryptionError("Malformed token");
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
  } catch {
    // Wrong key, or the ciphertext/tag was altered.
    throw new DecryptionError();
  }
}
