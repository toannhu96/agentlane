import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { base64UrlDecode } from "agent-id-lane-core";

export interface StoredKey {
  /** Private Ed25519 JWK. Never leaves this machine. */
  jwk: JsonWebKey;
  pubKey: Uint8Array;
  createdAt: string;
}

const keyPath = (home: string) => join(home, "key.json");

export async function generateKey(): Promise<StoredKey> {
  const pair = (await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  // WebCrypto labels the key "Ed25519"; JOSE and web-bot-auth expect "EdDSA".
  jwk.alg = "EdDSA";
  delete jwk.key_ops;
  delete jwk.ext;
  return { jwk, pubKey: base64UrlDecode(jwk.x!), createdAt: new Date().toISOString() };
}

/** Write the key so that only the current user can read it. Refuses to overwrite unless told to. */
export async function saveKey(home: string, key: StoredKey, options: { overwrite?: boolean } = {}): Promise<string> {
  await mkdir(home, { recursive: true, mode: 0o700 });
  await chmod(home, 0o700);
  const path = keyPath(home);
  const body = JSON.stringify({ jwk: key.jwk, createdAt: key.createdAt }, null, 2);
  if (options.overwrite) {
    const backup = await readFile(path, "utf8").catch(() => null);
    if (backup !== null) await rename(path, `${path}.previous`);
  }
  // "wx" fails if the file exists, so a key is never silently replaced.
  await writeFile(path, body, { mode: 0o600, flag: "wx" });
  return path;
}

export async function loadKey(home: string): Promise<StoredKey | null> {
  const text = await readFile(keyPath(home), "utf8").catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return null;
    throw err;
  });
  if (text === null) return null;
  const parsed = JSON.parse(text) as { jwk: JsonWebKey; createdAt: string };
  if (parsed.jwk?.kty !== "OKP" || parsed.jwk.crv !== "Ed25519" || !parsed.jwk.x || !parsed.jwk.d) {
    throw new Error("Key file is not an Ed25519 private JWK");
  }
  return { jwk: parsed.jwk, pubKey: base64UrlDecode(parsed.jwk.x), createdAt: parsed.createdAt };
}
