// Runs the benchmark from the command line and merges results into data/results.json.
//   npx tsx scripts/eval.ts nemotron,claude-direct,claude
//   npx tsx scripts/eval.ts nemotron-photo,claude-photo   (photos in data/photos, see make-photos.ts)
import fs from "node:fs";
import { CONFIGS } from "../lib/configs";
import { DATASET } from "../lib/dataset";
import { evalOne } from "../lib/runEval";
import { summarize, type ContractScore } from "../lib/score";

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
        out.push(await evalOne(c, name));
        process.stdout.write(".");
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    console.log(`\n${name}`, summarize(out));
    const errs = out.filter((s) => s.error);
    if (errs.length) console.log("errors:", errs.slice(0, 3).map((e) => e.error));
    saved.runs[name] = out.sort((a, b) => a.id.localeCompare(b.id));
    saved.configs[name] = { label: cfg.label, model: cfg.photo ? `${cfg.reader?.model ?? cfg.checker.model} (reads) + ${cfg.checker.model}` : cfg.checker.model, mode: cfg.mode, photo: !!cfg.photo };
  }
  saved.ranAt = new Date().toISOString();
  fs.writeFileSync(file, JSON.stringify(saved, null, 2));
})();
