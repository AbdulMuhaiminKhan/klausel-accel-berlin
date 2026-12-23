// An answer about § 5 must open § 5, not the fifth block of the contract.
import assert from "node:assert/strict";
import { test } from "node:test";
import { splitClauses } from "../lib/check";
import { clauseTags, readableAnswer, resolveCites } from "../lib/cite";
import { DATASET } from "../lib/dataset";

test("a cited section opens the clause with that number in every benchmark contract", () => {
  for (const c of DATASET) {
    const clauses = splitClauses(c.text);
    const tags = clauseTags(clauses);
    for (const clause of clauses) {
      const no = clause.text.match(/^§\s*(\d+)/)?.[1];
      if (no) assert.deepEqual(resolveCites([`§${no}`], tags), [clause.id], `${c.id} § ${no}`);
    }
  }
});

test("clauses without a number, or with a repeated one, keep our id", () => {
  const tags = clauseTags([
    { id: "c1", text: "Mietvertrag" },
    { id: "c2", text: "§ 1 Mietsache" },
    { id: "c3", text: "§ 2a Miete" },
    { id: "c4", text: "§ 1 Anlage" },
  ]);
  assert.deepEqual([...tags.values()], ["c1", "c2", "§2a", "c4"]);
});

test("citations are cleaned, deduplicated and dropped when unknown", () => {
  const tags = clauseTags([{ id: "c1", text: "Vertrag" }, { id: "c7", text: "§ 5 Bei Auszug" }]);
  assert.deepEqual(resolveCites(["[§ 5]", "§5", "c1", "c5", "§9"], tags), ["c7", "c1"]);
  assert.deepEqual(resolveCites(undefined, tags), []);
});

test("answers name sections and never show our ids", () => {
  assert.equal(readableAnswer("Clause [§5] says so [c2], see [§ 14]."), "Clause § 5 says so, see § 14.");
});
