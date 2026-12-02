// Runs the benchmark from the command line and merges results into data/results.json.
//   npx tsx scripts/eval.ts nemotron,claude-direct,claude
import fs from "node:fs";
import { checkContract } from "../lib/check";
import { CONFIGS } from "../lib/configs";
import { DATASET } from "../lib/dataset";
import { scoreRun, summarize, type ContractScore } from "../lib/score";

const names = (process.argv[2] ?? "claude-direct,claude").split(",");
const only = process.argv[3] ? process.argv[3].split(",") : null;
const file = "data/results.json";
const saved = JSON.parse(fs.readFileSync(file, "utf8") || "{}");
saved.runs ??= {};
saved.configs ??= {};

(async () => {
  for (const name of names) {
    const cfg = CONFIGS[name];
    const items = DATASET.filter((c) => !only || only.includes(c.id));
    const out: ContractScore[] = [];
    let i = 0;
    const worker = async () => {
      while (i < items.length) {
        const c = items[i++];
        try {
          const r = await checkContract({ text: c.text, checker: cfg.checker, mode: cfg.mode });
          out.push(scoreRun(c, r));
        } catch (e) {
          out.push({ id: c.id, tp: 0, fn: 0, fp: 0, trapsFlagged: 0, traps: 0, rightType: 0, dropped: 0, ms: 0, usd: 0, error: String(e).slice(0, 200) });
        }
        process.stdout.write(".");
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    console.log(`\n${name}`, summarize(out));
    const errs = out.filter((s) => s.error);
    if (errs.length) console.log("errors:", errs.slice(0, 3).map((e) => e.error));
    saved.runs[name] = out.sort((a, b) => a.id.localeCompare(b.id));
    saved.configs[name] = { label: cfg.label, model: cfg.checker.model, mode: cfg.mode };
  }
  saved.ranAt = new Date().toISOString();
  fs.writeFileSync(file, JSON.stringify(saved, null, 2));
})();
