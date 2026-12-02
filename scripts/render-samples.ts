// Renders sample contracts as page photos for the photo demo.
import { chromium } from "playwright";
import { DATASET } from "../lib/dataset";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 1270 }, deviceScaleFactor: 1.5 });
  for (const id of ["R01", "R02", "A01", "A02"]) {
    const c = DATASET.find((x) => x.id === id)!;
    const body = esc(c.text).split("\n\n").map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
    await page.setContent(`<html><body style="margin:0;background:#fff"><div style="padding:60px 70px;font:15px/1.5 Georgia,serif;color:#111">${body}</div></body></html>`);
    await page.screenshot({ path: `public/samples/${id}.png`, fullPage: true });
  }
  await browser.close();
})();
