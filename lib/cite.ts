// How a question about a contract names its clauses. Our ids count every block, so "c5" is often
// not § 5, and the model mixed the two up. Clauses with a section number are therefore shown to it
// under that number, and its citations are turned back into our ids here, without a model.
import type { Clause } from "./check";

const sectionOf = (text: string) => text.match(/^§\s*(\d+\s?[a-z]?)(?![\p{L}\d])/u)?.[1].replace(/\s/g, "");

// Clause id to the name the model sees: "§5", or our own id if there is no number or it is used twice.
export function clauseTags(clauses: Clause[]): Map<string, string> {
  const nos = clauses.map((c) => sectionOf(c.text));
  return new Map(clauses.map((c, i) => [c.id, nos[i] && nos.indexOf(nos[i]) === nos.lastIndexOf(nos[i]) ? `§${nos[i]}` : c.id]));
}

const clean = (ref: string) => ref.replace(/[[\]\s]/g, "");

// Clause ids for the citations, in order and without repeats. Unknown ones are dropped.
export function resolveCites(cites: unknown, tags: Map<string, string>): string[] {
  const byTag = new Map([...tags].map(([id, tag]) => [tag, id]));
  const found = (Array.isArray(cites) ? cites : []).flatMap((c) => byTag.get(clean(String(c))) ?? []);
  return [...new Set(found)];
}

// "[§5]" becomes "§ 5" in the text; our own ids mean nothing to a reader and are removed.
export function readableAnswer(answer: string): string {
  return answer.replace(/\[§\s*(\d+\s?[a-z]?)\]/g, "§ $1").replace(/\s*\[c\d+\]/g, "");
}
