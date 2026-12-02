// Renders every benchmark contract as a phone-style photo of a printed page
// (slight tilt, uneven light, JPEG compression) into data/photos/<id>.jpg.
//   npx tsx scripts/make-photos.ts
import fs from "node:fs";
// @ts-expect-error Playwright is a dev tool here, not a project dependency.
import { chromium } from "playwright";
import { DATASET } from "../lib/dataset";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

(async () => {
  fs.mkdirSync("data/photos", { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1400 }, deviceScaleFactor: 1 });
  for (const [i, c] of DATASET.entries()) {
    // Deterministic variation per contract so the benchmark is reproducible.
    const tilt = ((i * 7) % 9) / 2 - 2; // -2 to 2 degrees
    const light = 0.1 + ((i * 5) % 7) / 30; // shadow strength
    const html = `<html><body style="margin:0;background:#6b6359;display:grid;place-items:center;min-height:100vh;padding:40px">
      <div style="transform:rotate(${tilt}deg);background:#fbf9f3;width:860px;padding:64px 72px;box-shadow:0 10px 30px rgba(0,0,0,.45);
        font:17px/1.5 Georgia,'DejaVu Serif',serif;color:#1d1d1d;white-space:pre-wrap;position:relative">${esc(c.text)}
        <div style="position:absolute;inset:0;background:linear-gradient(115deg,rgba(0,0,0,0) 40%,rgba(0,0,0,${light.toFixed(2)}))"></div>
      </div></body></html>`;
    await p.setContent(html);
    const el = await p.$("body > div");
    await el!.screenshot({ path: `data/photos/${c.id}.jpg`, type: "jpeg", quality: 72 });
  }
  await b.close();
  console.log(`wrote ${DATASET.length} photos`);
})();
