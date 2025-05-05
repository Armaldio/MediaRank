// supabase/functions/_shared/encryption.ts
import { encode } from "https://deno.land/std@0.208.0/encoding/base64.ts";
import { decode } from "https://deno.land/std@0.208.0/encoding/base64.ts";

const ALGORITHM = "AES-GCM";
const KEY_USAGE: KeyUsage[] = ["encrypt", "decrypt"];

// Function to import a CryptoKey from a base64 encoded string
export async function importKey(base64Key: string): Promise<CryptoKey> {
  const keyBytes = decode(base64Key);
  if (keyBytes.length !== 32) { // AES-256 requires a 32-byte key
      throw new Error("Invalid key length. TOKEN_ENCRYPTION_KEY must be a 32-byte key encoded in base64.");
  }
  return await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: ALGORITHM },
    false, // Keep the key non-extractable
    KEY_USAGE
  );
}

// Function to encrypt data
export async function encrypt(
  data: string,
  key: CryptoKey
): Promise<{ encryptedData: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 12 bytes IV for AES-GCM
  const encodedData = new TextEncoder().encode(data);

  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv: iv },
    key,
    encodedData
  );

  return {
    encryptedData: encode(new Uint8Array(encryptedBuffer)), // Return as base64 string
    iv: encode(iv), // Return IV as base64 string
  };
}

// Function to decrypt data (useful if you need to read tokens server-side later)
export async function decrypt(
  encryptedBase64: string,
  ivBase64: string,
  key: CryptoKey
): Promise<string> {
  const iv = decode(ivBase64);
  const encryptedData = decode(encryptedBase64);

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv: iv },
    key,
    encryptedData
  );

  return new TextDecoder().decode(decryptedBuffer);
}

// --- Helper to generate a new key (run this once locally) ---
/*
async function generateAndExportKey() {
    const key = await crypto.subtle.generateKey({ name: ALGORITHM, length: 256 }, true, KEY_USAGE);
    const exportedKey = await crypto.subtle.exportKey("raw", key);
    console.log("Generated Base64 Key (Set as TOKEN_ENCRYPTION_KEY env var):", encode(new Uint8Array(exportedKey)));
}
// generateAndExportKey();
*/