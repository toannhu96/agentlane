// Captures real screenshots of the live product for the promo (no mock-ups).
// Usage: node capture.mjs
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const CHROME = new URL(
  "./node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell",
  import.meta.url,
).pathname;
const OUT = new URL("./public/footage/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const SHOTS = [
  { name: "demo", url: "https://agentid.mermail.app/", wait: 6000, fullPage: true },
  { name: "skill", url: "https://agentid.mermail.app/skill.md", wait: 1000, fullPage: false },
  {
    name: "keydir",
    url: "https://kop4kiualupsioxrojennkbznnvkimdwzgqgfc3xakuxopuct5ua.agents.mermail.app/.well-known/http-message-signatures-directory",
    wait: 1000,
    fullPage: false,
  },
  {
    name: "bscscan-tx",
    url: "https://bscscan.com/tx/0x6e63eb70e7bc79f96f5fb2f5fca9772af832220af70b25c84739f36c691afa5a",
    wait: 6000,
    fullPage: false,
  },
  {
    name: "bscscan-registry",
    url: "https://bscscan.com/address/0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156",
    wait: 6000,
    fullPage: false,
  },
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
try {
  for (const shot of SHOTS) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 2 });
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
    try {
      const res = await page.goto(shot.url, { waitUntil: "networkidle2", timeout: 45000 });
      await new Promise((r) => setTimeout(r, shot.wait));
      await page.screenshot({ path: `${OUT}${shot.name}.png`, fullPage: shot.fullPage });
      console.log(`${shot.name}: HTTP ${res?.status()} -> ${shot.name}.png, title "${await page.title()}"`);
    } catch (err) {
      console.log(`${shot.name}: FAILED ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
