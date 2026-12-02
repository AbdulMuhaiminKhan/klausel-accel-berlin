// Grades one checker run against the gold labels of a test contract.
import type { CheckResult } from "./check";
import type { TestContract } from "./dataset";

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export type ContractScore = {
  id: string;
  tp: number; // red-flag clauses that were flagged
  fn: number; // red-flag clauses that were missed
  fp: number; // fine clauses that were flagged (traps included)
  trapsFlagged: number;
  traps: number;
  rightType: number; // flagged red flags that also got the right catalog id
  dropped: number; // flags removed by the verifier
  ms: number;
  usd: number;
  readAcc?: number; // photo runs: share of the source words found in the transcript
  error?: string;
};

export function scoreRun(c: TestContract, r: CheckResult): ContractScore {
  const flaggedClauseText = (id: string) => norm(r.clauses.find((x) => x.id === id)?.text ?? "");
  const flagged = r.flags.map((f) => ({ text: flaggedClauseText(f.clause), flag: f.flag }));
  const goldHit = (g: { text: string }) => flagged.filter((f) => f.text.includes(norm(g.text).slice(0, 60)));

  let tp = 0, fn = 0, fp = 0, trapsFlagged = 0, rightType = 0;
  const used = new Set<number>();
  for (const g of c.gold) {
    const hits = goldHit(g);
    hits.forEach((h) => used.add(flagged.indexOf(h)));
    if (g.label && g.label !== "trap") {
      if (hits.length) {
        tp++;
        if (hits.some((h) => h.flag === g.label)) rightType++;
      } else fn++;
    } else if (hits.length) {
      fp++;
      if (g.label === "trap") trapsFlagged++;
    }
  }
  // Flags on text that matches no gold clause (title, parties) are false positives too.
  fp += flagged.filter((_, i) => !used.has(i)).length;
  return {
    id: c.id,
    tp,
    fn,
    fp,
    trapsFlagged,
    traps: c.gold.filter((g) => g.label === "trap").length,
    rightType,
    dropped: r.dropped.length,
    ms: r.ms,
    usd: r.usd,
  };
}

// Word-level recall of the source text in the transcript (order-insensitive, counts repeats).
export function readAccuracy(source: string, transcript: string): number {
  const words = (s: string) => norm(s).split(" ").filter(Boolean);
  const pool = new Map<string, number>();
  for (const w of words(transcript)) pool.set(w, (pool.get(w) ?? 0) + 1);
  const src = words(source);
  let hit = 0;
  for (const w of src) {
    const n = pool.get(w) ?? 0;
    if (n > 0) {
      hit++;
      pool.set(w, n - 1);
    }
  }
  return src.length ? hit / src.length : 0;
}

export function summarize(scores: ContractScore[]) {
  const ok = scores.filter((s) => !s.error);
  const sum = (k: keyof ContractScore) => ok.reduce((a, s) => a + (s[k] as number), 0);
  const tp = sum("tp"), fp = sum("fp"), fn = sum("fn");
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const ms = ok.map((s) => s.ms).sort((a, b) => a - b);
  return {
    contracts: ok.length,
    errors: scores.length - ok.length,
    precision,
    precisionNoVerifier: tp + fp + sum("dropped") ? tp / (tp + fp + sum("dropped")) : 0,
    recall,
    f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0,
    trapFalseFlagRate: sum("traps") ? sum("trapsFlagged") / sum("traps") : 0,
    rightTypeRate: tp ? sum("rightType") / tp : 0,
    dropped: sum("dropped"),
    medianMs: !ms.length ? 0 : ms.length % 2 ? ms[(ms.length - 1) / 2] : (ms[ms.length / 2 - 1] + ms[ms.length / 2]) / 2,
    usdPerContract: ok.length ? sum("usd") / ok.length : 0,
    readAcc: ok.some((s) => s.readAcc !== undefined) ? ok.reduce((a, s) => a + (s.readAcc ?? 0), 0) / ok.length : null,
  };
}
