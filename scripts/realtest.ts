// Real-world test, next to the synthetic benchmark.
//   data/real/templates/<type>-<name>.txt  real published contract templates (text from the PDF)
//   data/real/court.json                    clauses quoted word for word in German court rulings,
//                                           labelled by the court: [{type, text, source, url, valid, flag?}]
// Part A: each template alone. Every flag is listed for hand review (published templates are
//         mostly lawful, so flags here are candidate false alarms).
// Part B: each court clause is added as a new paragraph to a template of the same type.
//         Invalid clause flagged = hit; valid clause flagged = false alarm.
// Usage: npx tsx scripts/realtest.ts nemotron claude-direct
import fs from "node:fs";
import path from "node:path";
import { checkContract } from "../lib/check";
import { CONFIGS } from "../lib/configs";
import type { ContractType } from "../lib/catalog";

type Court = { type: ContractType; text: string; source: string; url: string; valid: boolean; flag?: string };
const dir = path.join(process.cwd(), "data", "real");
const templates = fs
  .readdirSync(path.join(dir, "templates"))
  .filter((f) => f.endsWith(".txt"))
  .map((f) => ({ name: f.replace(/\.txt$/, ""), type: f.split("-")[0] as ContractType, text: fs.readFileSync(path.join(dir, "templates", f), "utf8") }));
const court: Court[] = JSON.parse(fs.readFileSync(path.join(dir, "court.json"), "utf8"));
const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

async function pool<T, R>(xs: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(xs.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const k = i++; out[k] = await fn(xs[k]); } }));
  return out;
}

const configs = process.argv.slice(2).flatMap((a) => a.split(",")).filter(Boolean);
if (!configs.length) configs.push("nemotron", "claude-direct");
const report: Record<string, unknown> = { date: new Date().toISOString(), templates: templates.map((t) => t.name), courtClauses: court.length, runs: {} };

async function main() {
for (const name of configs) {
  const cfg = CONFIGS[name];
  const run = (text: string, type: ContractType) => checkContract({ text, checker: cfg.checker, mode: cfg.mode, type });

  const partA = await pool(templates, 3, async (t) => {
    try {
      const r = await run(t.text, t.type);
      return { template: t.name, clauses: r.clauses.length, flags: r.flags.map((f) => ({ flag: f.flag, quote: f.quote, note: f.note })), ms: r.ms, usd: r.usd };
    } catch (e) {
      return { template: t.name, error: String((e as Error).message).slice(0, 200) };
    }
  });

  const partB = await pool(court, 4, async (c) => {
    const pick = templates.filter((t) => t.type === c.type);
    const t = pick[court.indexOf(c) % pick.length];
    if (!t) return { source: c.source, error: `no ${c.type} template` };
    const text = `${t.text.trim()}\n\n§ 99 Zusätzliche Vereinbarung\n${c.text}`;
    try {
      const r = await run(text, c.type);
      const target = r.clauses.find((x) => squash(x.text).includes(squash(c.text).slice(0, 60)));
      const hit = r.flags.filter((f) => f.clause === target?.id);
      return { source: c.source, valid: c.valid, expected: c.flag ?? null, flagged: hit.length > 0, ids: hit.map((f) => f.flag), ms: r.ms, usd: r.usd };
    } catch (e) {
      return { source: c.source, valid: c.valid, error: String((e as Error).message).slice(0, 200) };
    }
  });

  const B = partB.filter((x) => !("error" in x && x.error)) as { valid: boolean; flagged: boolean; usd: number; ms: number }[];
  const invalid = B.filter((x) => !x.valid);
  const valid = B.filter((x) => x.valid);
  const summary = {
    templateFlags: partA.reduce((s, x) => s + ("flags" in x ? (x.flags?.length ?? 0) : 0), 0),
    invalidCaught: `${invalid.filter((x) => x.flagged).length}/${invalid.length}`,
    validFlagged: `${valid.filter((x) => x.flagged).length}/${valid.length}`,
    errors: partA.length + partB.length - partA.filter((x) => !("error" in x)).length - B.length,
    usd: [...partA, ...partB].reduce((s, x) => s + (("usd" in x && x.usd) || 0), 0),
  };
  (report.runs as Record<string, unknown>)[name] = { summary, partA, partB };
  console.log(name, JSON.stringify(summary));
}

fs.writeFileSync(path.join(process.cwd(), "data", "real-results.json"), JSON.stringify(report, null, 2));
console.log("wrote data/real-results.json");
}
main();
