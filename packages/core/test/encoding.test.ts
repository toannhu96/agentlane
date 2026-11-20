import { describe, expect, it } from "vitest";
import {
  KEY_LABEL_LENGTH,
  base64UrlDecode,
  bytesToHex,
  decodeKeyLabel,
  encodeKeyLabel,
  hexToBytes,
  pubKeyFromSignatureAgent,
  publicJwk,
  signatureAgentUrl,
} from "../src/index.js";
import { cachedKeyChecker, type KeyStatus } from "../src/index.js";

const randomKey = () => crypto.getRandomValues(new Uint8Array(32));

describe("key labels", () => {
  it("round-trips random keys as 52-char lowercase DNS labels", () => {
    for (let i = 0; i < 200; i++) {
      const key = randomKey();
      const label = encodeKeyLabel(key);
      expect(label).toMatch(/^[a-z2-7]{52}$/);
      expect(label.length).toBe(KEY_LABEL_LENGTH);
      expect(decodeKeyLabel(label)).toEqual(key);
    }
  });

  it("matches the RFC 4648 vector shape for known bytes", () => {
    expect(encodeKeyLabel(new Uint8Array(32))).toBe("a".repeat(52));
    expect(encodeKeyLabel(new Uint8Array(32).fill(0xff))).toBe("7".repeat(51) + "q");
  });

  it("rejects wrong length, bad characters and non-canonical encodings", () => {
    expect(decodeKeyLabel("a".repeat(51))).toBeNull();
    expect(decodeKeyLabel("a".repeat(53))).toBeNull();
    expect(decodeKeyLabel("A".repeat(52))).toBeNull();
    expect(decodeKeyLabel("1".repeat(52))).toBeNull();
    // last character carries only one significant bit; anything else is non-canonical
    expect(decodeKeyLabel("a".repeat(51) + "b")).toBeNull();
    expect(() => encodeKeyLabel(new Uint8Array(31))).toThrow();
  });
});

describe("signature agent urls", () => {
  const key = randomKey();
  const url = signatureAgentUrl(key, "agents.example.com");

  it("builds and parses the canonical form", () => {
    expect(url).toBe(`https://${encodeKeyLabel(key)}.agents.example.com`);
    expect(pubKeyFromSignatureAgent(url, "agents.example.com")).toEqual(key);
    expect(pubKeyFromSignatureAgent(url.toUpperCase().replace("HTTPS", "https"), ".Agents.Example.com.")).toEqual(key);
  });

  it("rejects anything that is not a bare https origin under the suffix", () => {
    const label = encodeKeyLabel(key);
    const bad = [
      `http://${label}.agents.example.com`,
      `https://${label}.agents.example.com:8443`,
      `https://user@${label}.agents.example.com`,
      `https://${label}.agents.example.com/path`,
      `https://${label}.agents.example.com/?q=1`,
      `https://${label}.evil.com`,
      `https://${label}.agents.example.com.evil.com`,
      `https://x.${label}.agents.example.com`,
      `https://${label}agents.example.com`,
      "https://agents.example.com",
      "not a url",
    ];
    for (const uri of bad) expect(pubKeyFromSignatureAgent(uri, "agents.example.com"), uri).toBeNull();
  });
});

describe("helpers", () => {
  it("converts hex and JWK", () => {
    const key = randomKey();
    expect(hexToBytes(bytesToHex(key))).toEqual(key);
    expect(() => hexToBytes("0xzz")).toThrow();
    const jwk = publicJwk(key);
    expect(jwk).toMatchObject({ kty: "OKP", crv: "Ed25519" });
    expect(base64UrlDecode(jwk.x)).toEqual(key);
  });
});

describe("cachedKeyChecker", () => {
  it("caches results and respects key expiry", async () => {
    let calls = 0;
    const nowSec = Math.floor(Date.now() / 1000);
    const statuses: Record<string, KeyStatus> = {
      "0x01": { valid: true, owner: "0x0000000000000000000000000000000000000001", expiresAt: nowSec + 3600 },
      "0x02": { valid: true, owner: "0x0000000000000000000000000000000000000001", expiresAt: nowSec - 1 },
    };
    const check = cachedKeyChecker(async (k) => {
      calls++;
      return statuses[k]!;
    });
    await check("0x01");
    await check("0x01");
    expect(calls).toBe(1);
    await check("0x02");
    await check("0x02"); // already past expiry, so never served from cache
    expect(calls).toBe(3);
  });
});
