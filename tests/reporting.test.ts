// The numbers in README.md and data/real-review.md must match the saved runs they describe,
// and the scoring must still give a perfect checker a perfect score.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { type CheckResult, detectType, maskPii, splitClauses } from "../lib/check";
import { DATASET } from "../lib/dataset";
import { type ContractScore, scoreRun, summarize } from "../lib/score";

const read = (f: string) => fs.readFileSync(f, "utf8");
const readme = read("README.md");
const review = read("data/real-review.md");
const row = (text: string, start: string) => {
  const line = text.split("\n").find((l) => l.replace(/\*/g, "").startsWith(`| ${start}`));
  assert.ok(line, `no table row "${start}"`);
  return line.replace(/\*/g, "").split("|").slice(1, -1).map((c) => c.trim());
};

type Run = { summary: { templateFlags: number; invalidCaught: string; validFlagged: string; usd: number }; partB: { source: string; valid: boolean; flagged?: boolean; error?: string }[] };
const real = JSON.parse(read("data/real-results.json")).runs as Record<string, Run>;

test("real-world results in the README match the saved run", () => {
  for (const [name, start] of [["nemotron", "Klausel on Nemotron | 1"], ["claude-direct", "Claude Opus 5.5 asked directly | 1"]]) {
    const { invalidCaught, validFlagged, usd } = real[name].summary;
    assert.deepEqual(row(readme, start).slice(1), [invalidCaught.replace("/", " of "), validFlagged.replace("/", " of "), `$${usd.toFixed(2)}`]);
  }
});

test("the review's current results match the saved run", () => {
  for (const name of ["nemotron", "claude-direct"]) {
    const { templateFlags, invalidCaught, validFlagged, usd } = real[name].summary;
    assert.deepEqual(row(review, `\`${name}\``).slice(1), [invalidCaught.replace("/", " of "), validFlagged.replace("/", " of "), String(templateFlags), `$${usd.toFixed(2)}`]);
  }
});

test("the review names every current miss and false alarm", () => {
  const current = review.split("## First run")[0];
  for (const c of real.nemotron.partB.filter((x) => !x.error && x.flagged === x.valid)) {
    const file = c.source.match(/(?:[IVX]+ ZR|\d+ AZR) \d+\/\d+/)![0];
    assert.ok(current.includes(file), `${file} is not in the current section`);
  }
});

test("synthetic results in the README match the saved runs", () => {
  const runs = JSON.parse(read("data/results.json")).runs as Record<string, ContractScore[]>;
  const rows: Record<string, string> = {
    nemotron: "Klausel on Nemotron 3.5",
    deepseek: "Klausel on DeepSeek",
    claude: "Klausel pipeline on Claude",
    "claude-direct": "Claude Opus 5.5 asked directly | 0",
    "nemotron-direct": "Nemotron asked directly",
    "nemotron-photo": "From phone photos: Nemotron",
    "claude-photo": "From phone photos: Claude",
  };
  for (const [name, start] of Object.entries(rows)) {
    const s = summarize(runs[name]);
    const [, f1, traps, time, usd] = row(readme, start);
    assert.equal(f1, s.f1.toFixed(2), name);
    assert.equal(parseFloat(traps).toFixed(1), (s.trapFalseFlagRate * 100).toFixed(1), name);
    assert.equal(time, `${(s.medianMs / 1000).toFixed(1)} s`, name);
    assert.ok(Math.abs(parseFloat(usd.slice(1)) - s.usdPerContract) < 0.0005, name);
  }
});

test("a perfect checker scores F1 1 on the benchmark", () => {
  const s = summarize(
    DATASET.map((c) => {
      const masked = maskPii(c.text);
      const clauses = splitClauses(masked);
      assert.equal(detectType(masked), c.type, c.id);
      const flags = c.gold
        .filter((g) => g.label && g.label !== "trap")
        .map((g) => ({ clause: clauses.find((x) => x.text.includes(g.text.slice(0, 50)))!.id, flag: g.label, quote: g.text.slice(0, 80) }));
      return scoreRun(c, { type: c.type, clauses, flags, dropped: [], transcript: masked, steps: [], ms: 1, usd: 0 } as CheckResult);
    }),
  );
  assert.equal(s.f1, 1);
  assert.equal(s.trapFalseFlagRate, 0);
});

test("masking covers German phone formats and leaves dates and amounts alone", () => {
  for (const p of ["+49 (0)30 1234567", "(030) 1234567", "030/123 45 67", "+49 170 1234567", "0170-1234567"]) assert.equal(maskPii(`Tel. ${p}, Berlin`), "Tel. [PHONE], Berlin", p);
  for (const t of ["ab 01.05.2027 für 3.400 EUR", "§ 10 (1) 2 BGB", "0,5 % ab 01.01.2027", "10115 Berlin, 030 (2)"]) assert.equal(maskPii(t), t);
});
