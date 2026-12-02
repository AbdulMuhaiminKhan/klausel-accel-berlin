// Build-time collection of public source links for each catalog rule, via Tavily search.
// Only the catalog's own law citations are searched; no contract text is ever sent.
// Usage: npx tsx scripts/sources.ts   (reads tavily_api_key from ../klausel-keys.env or TAVILY_API_KEY)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { CATALOG } from "../lib/catalog";

function apiKey(): string | undefined {
  if (process.env.TAVILY_API_KEY) return process.env.TAVILY_API_KEY;
  const p = join(process.cwd(), "..", "klausel-keys.env");
  if (!existsSync(p)) return undefined;
  const line = readFileSync(p, "utf8").split("\n").find((l) => l.startsWith("tavily_api_key="));
  return line?.slice("tavily_api_key=".length).trim() || undefined;
}

const DOMAINS = [
  "gesetze-im-internet.de",
  "dejure.org",
  "bundesgerichtshof.de",
  "bundesarbeitsgericht.de",
  "verbraucherzentrale.de",
];
const TYPE_DE = { rental: "Mietvertrag", employment: "Arbeitsvertrag", subscription: "Vertrag Laufzeit" } as const;

// German terms the catalog already quotes in parentheses, e.g. "(Kaution)".
function germanTerms(text: string): string {
  return [...text.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]).join(" ");
}

type Link = { title: string; url: string };

// A hit only counts if it points at something the rule actually cites:
// the same section, article or case number. Search alone returns near misses.
function cites(law: string, l: Link): boolean {
  let url = l.url;
  try { url = decodeURIComponent(l.url); } catch {}
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
  const hay = norm(l.title + " " + url);
  for (const m of law.matchAll(/(?:BGH|BAG)?\s*([IVX]+ ZR \d+\/\d+|\d+ AZR \d+\/\d+)/g)) {
    if (hay.includes(norm(m[1]))) return true;
  }
  for (const m of law.matchAll(/§\s*(\d+[a-z]?)/g)) {
    const n = m[1];
    if (new RegExp(`(__|/)${n}\\.html`).test(url) || new RegExp(`§\\s*${n}(?![0-9])`).test(l.title)) return true;
  }
  for (const m of law.matchAll(/Art\.\s*(\d+)/g)) {
    if (url.includes(`art_${m[1]}.html`) || new RegExp(`Art\\.?\\s*${m[1]}(?![0-9])`).test(l.title)) return true;
  }
  return false;
}

async function search(key: string, query: string): Promise<Link[]> {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: key, query, include_domains: DOMAINS, max_results: 2 }),
  });
  if (!res.ok) throw new Error(`Tavily ${res.status}`);
  const data = (await res.json()) as { results?: { title: string; url: string }[] };
  return (data.results ?? []).map((r) => ({ title: r.title, url: r.url.replace(/^http:/, "https:") }));
}

async function main() {
  const key = apiKey();
  if (!key) {
    console.log("No Tavily key found; skipping.");
    return;
  }
  const out: Record<string, Link[]> = {};
  const queue = [...CATALOG];
  const worker = async () => {
    for (let r = queue.shift(); r; r = queue.shift()) {
      const query = `${r.law} ${TYPE_DE[r.type]} ${germanTerms(r.detect)} Klausel unwirksam`.replace(/\s+/g, " ").trim();
      try {
        let hits = (await search(key, query)).filter((l) => cites(r.law, l));
        if (!hits.length) {
          const first = r.law.split(";")[0].trim();
          hits = (await search(key, `${first} Gesetz Wortlaut`)).filter((l) => cites(r.law, l));
        }
        out[r.id] = hits;
      } catch (e) {
        console.log(r.id, String(e));
        out[r.id] = [];
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  const sorted = Object.fromEntries(CATALOG.map((r) => [r.id, out[r.id] ?? []]));
  writeFileSync(join(process.cwd(), "data", "sources.json"), JSON.stringify(sorted, null, 2) + "\n");
  const found = Object.values(sorted).filter((l) => l.length).length;
  console.log(`Wrote data/sources.json: ${found} of ${CATALOG.length} rules have a link.`);
}

main();
