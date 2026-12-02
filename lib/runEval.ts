// Runs one benchmark contract through one config and grades it. Shared by the CLI and /api/eval.
import fs from "node:fs";
import path from "node:path";
import { checkContract, maskPii } from "./check";
import { CONFIGS } from "./configs";
import type { TestContract } from "./dataset";
import { readAccuracy, scoreRun, type ContractScore } from "./score";

const photo = (id: string) =>
  "data:image/jpeg;base64," + fs.readFileSync(path.join(process.cwd(), "data", "photos", `${id}.jpg`)).toString("base64");

export async function evalOne(c: TestContract, config: string): Promise<ContractScore> {
  const cfg = CONFIGS[config];
  try {
    const r = cfg.photo
      ? await checkContract({ images: [photo(c.id)], reader: cfg.reader, checker: cfg.checker, mode: cfg.mode, type: c.type })
      : await checkContract({ text: c.text, checker: cfg.checker, mode: cfg.mode });
    const s = scoreRun(c, r);
    if (cfg.photo) s.readAcc = readAccuracy(maskPii(c.text), r.transcript);
    return s;
  } catch (e) {
    return { id: c.id, tp: 0, fn: 0, fp: 0, trapsFlagged: 0, traps: 0, rightType: 0, dropped: 0, ms: 0, usd: 0, error: String((e as Error).message ?? e).slice(0, 200) };
  }
}
