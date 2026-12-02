// Offline check of splitting, masking and grading, using a perfect "oracle" checker.
import { DATASET } from "../lib/dataset";
import { splitClauses, maskPii, detectType, type CheckResult } from "../lib/check";
import { scoreRun, summarize } from "../lib/score";

const scores = DATASET.map((c) => {
  const masked = maskPii(c.text);
  const clauses = splitClauses(masked);
  if (detectType(masked) !== c.type) console.log("type mismatch", c.id);
  const flags = c.gold
    .filter((g) => g.label && g.label !== "trap")
    .map((g) => {
      const cl = clauses.find((x) => x.text.includes(g.text.slice(0, 50)))!;
      return { clause: cl.id, flag: g.label, quote: g.text.slice(0, 80) };
    });
  const r = { type: c.type, clauses, flags, dropped: [], transcript: masked, steps: [], ms: 1, usd: 0 } as CheckResult;
  return scoreRun(c, r);
});
console.log(summarize(scores));
const c = DATASET[0];
console.log(maskPii(c.text).slice(0, 400));
console.log(splitClauses(maskPii(c.text)).length, "clauses;", c.gold.length, "gold");
const bad = DATASET.reduce((a, c) => a + c.gold.filter((g) => g.label && g.label !== "trap").length, 0);
const traps = DATASET.reduce((a, c) => a + c.gold.filter((g) => g.label === "trap").length, 0);
console.log({ bad, traps });
