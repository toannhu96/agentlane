const ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";
const KEY_BYTES = 32;
/** Length of a base32-encoded 32-byte key without padding. Fits a DNS label (max 63). */
export const KEY_LABEL_LENGTH = 52;

function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(text: string): Uint8Array | null {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of text) {
    const index = ALPHABET.indexOf(char);
    if (index === -1) return null;
    value = ((value << 5) | index) & 0xfff;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

function assertKey(pubKey: Uint8Array): void {
  if (pubKey.length !== KEY_BYTES) throw new Error("Ed25519 public key must be 32 bytes");
}

/** Encode a raw Ed25519 public key as a lowercase DNS-safe label. */
export function encodeKeyLabel(pubKey: Uint8Array): string {
  assertKey(pubKey);
  return base32Encode(pubKey);
}

/** Decode a label produced by {@link encodeKeyLabel}. Returns null unless it is the canonical encoding. */
export function decodeKeyLabel(label: string): Uint8Array | null {
  if (label.length !== KEY_LABEL_LENGTH) return null;
  const bytes = base32Decode(label);
  if (!bytes || bytes.length !== KEY_BYTES) return null;
  return base32Encode(bytes) === label ? bytes : null;
}

export function bytesToHex(bytes: Uint8Array): `0x${string}` {
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (!/^([0-9a-fA-F]{2})*$/.test(clean)) throw new Error("Invalid hex string");
  return Uint8Array.from(clean.match(/.{2}/g) ?? [], (b) => parseInt(b, 16));
}

export function base64UrlEncode(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlDecode(text: string): Uint8Array {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/** Public JWK for a raw Ed25519 key, as published in a Web Bot Auth key directory. */
export function publicJwk(pubKey: Uint8Array): { kty: "OKP"; crv: "Ed25519"; x: string } {
  assertKey(pubKey);
  return { kty: "OKP", crv: "Ed25519", x: base64UrlEncode(pubKey) };
}

function normaliseSuffix(suffix: string): string {
  return suffix.toLowerCase().replace(/^\.+|\.+$/g, "");
}

/** The Signature-Agent URL for a key: `https://<label>.<gatewaySuffix>`. */
export function signatureAgentUrl(pubKey: Uint8Array, gatewaySuffix: string): string {
  return `https://${encodeKeyLabel(pubKey)}.${normaliseSuffix(gatewaySuffix)}`;
}

/** Extract the public key from a hostname of the form `<label>.<gatewaySuffix>`. */
export function pubKeyFromHost(hostname: string, gatewaySuffix: string): Uint8Array | null {
  const host = hostname.toLowerCase();
  const tail = `.${normaliseSuffix(gatewaySuffix)}`;
  if (!host.endsWith(tail)) return null;
  return decodeKeyLabel(host.slice(0, -tail.length));
}

/**
 * Extract the public key from a Signature-Agent URI. Only bare `https://<label>.<suffix>`
 * origins are accepted: no port, credentials, path, query or fragment.
 */
export function pubKeyFromSignatureAgent(uri: string, gatewaySuffix: string): Uint8Array | null {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
  if (url.pathname !== "/" || url.search || url.hash) return null;
  return pubKeyFromHost(url.hostname, gatewaySuffix);
}
