// The contract check pipeline:
//   1. read   - Nemotron VL transcribes photos of contract pages (skipped for text)
//   2. mask   - IBANs, e-mails and phone numbers are masked before any model checks the text
//               (a photo has to be read first, so the reading step does see them)
//   3. split  - the contract is cut into numbered clauses, without a model
//   4. check  - the model matches clauses to the fixed red-flag catalog and quotes them
//   5. verify - flags whose quote is not in the clause, or whose id is unknown, are dropped
import { BY_ID, CATALOG, type ContractType } from "./catalog";
import { UserError } from "./errors";
import { complete, completeJson, cost, fallbackModel, hasTokenFactory, MODELS, type ModelRef, type Usage } from "./llm";

export type Clause = { id: string; text: string };
export type Flag = { clause: string; flag: string | null; quote: string; note?: string };
export type CheckResult = {
  type: ContractType;
  clauses: Clause[];
  flags: Flag[]; // verified flags
  dropped: Flag[]; // flags the verifier rejected
  transcript: string;
  steps: { step: string; model: string; ms: number; usage: Usage; usd: number }[];
  ms: number;
  usd: number;
};

export function maskPii(text: string): string {
  return text
    .replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/g, "[IBAN]")
    .replace(/[\w.+-]{1,64}@[\w-]{1,255}\.[\w.]+/g, "[E-MAIL]") // bounded, so long input stays fast
    .replace(/(?:\+49|\(0|\b0)[\d\s/()-]{7,}\d/g, "[PHONE]");
}

export function detectType(text: string): ContractType {
  const t = text.toLowerCase();
  const count = (re: RegExp) => (t.match(re) ?? []).length;
  const scores: [ContractType, number][] = [
    ["rental", count(/miet|vermiet|wohnung|kaution|nebenkosten/g)],
    ["employment", count(/arbeitnehmer|arbeitgeber|gehalt|urlaub|probezeit|vergütung/g)],
    ["subscription", count(/mitglied|laufzeit|abo|tarif|vertragslaufzeit|fitness|mobilfunk|kündigungsfrist|monatsbeitrag/g)],
  ];
  return scores.sort((a, b) => b[1] - a[1])[0][0];
}

export function splitClauses(text: string): Clause[] {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: string[] = [];
  let cur: string[] = [];
  const heading = /^\s*(§\s*\d+|\d+\.\s|\(\d+\)|Art\.\s*\d+)/;
  for (const line of lines) {
    if ((heading.test(line) || !line.trim()) && cur.join(" ").trim()) {
      blocks.push(cur.join(" ").trim());
      cur = [];
    }
    if (line.trim()) cur.push(line.trim());
  }
  if (cur.join(" ").trim()) blocks.push(cur.join(" ").trim());
  // Merge a lone heading ("§ 4 Kaution") into the text that follows it.
  const merged: string[] = [];
  for (const b of blocks) {
    const prev = merged[merged.length - 1];
    if (prev && prev.length < 40 && heading.test(prev)) merged[merged.length - 1] = `${prev} ${b}`;
    else merged.push(b);
  }
  return merged.map((text, i) => ({ id: `c${i + 1}`, text }));
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[„“”"'‚‘’«»]/g, "")
    .replace(/[^\p{L}\p{N}%€§]+/gu, " ")
    .trim();

// Whitespace is ignored when matching, so a quote still matches text where a PDF or photo
// broke a word across lines ("Schön heitsreparaturen"). Every other character must match.
export function locateQuote(quote: string, clauses: Clause[], preferred?: string): string | null {
  const squash = (t: string) => norm(t).replace(/\s+/g, "");
  const q = squash(quote);
  if (q.length < 8) return null;
  const pref = clauses.find((c) => c.id === preferred);
  if (pref && squash(pref.text).includes(q)) return pref.id;
  return clauses.find((c) => squash(c.text).includes(q))?.id ?? null;
}

// Cut numbered clauses into parts of at most maxChars, for parallel model calls.
export function chunkClauses(clauses: Clause[], maxChars = 20000): Clause[][] {
  const parts: Clause[][] = [];
  let cur: Clause[] = [];
  let size = 0;
  for (const c of clauses) {
    if (size + c.text.length > maxChars && cur.length) {
      parts.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(c);
    size += c.text.length + 8;
  }
  if (cur.length) parts.push(cur);
  return parts;
}

// ---- prompts ----------------------------------------------------------------

const TYPE_DESC: Record<ContractType, string> = {
  rental: "residential rental contract (Mietvertrag)",
  employment: "employment contract (Arbeitsvertrag)",
  subscription: "consumer subscription contract (gym, mobile, internet or streaming)",
};

export function catalogPrompt(type: ContractType): string {
  const rules = CATALOG.filter((f) => f.type === type)
    .map((f) => `- ${f.id}: FLAG IF ${f.detect} DO NOT FLAG: ${f.notFlag}`)
    .join("\n");
  return `You review a German ${TYPE_DESC[type]} for clauses that are likely invalid under German law.

You may only use these red-flag ids:
${rules}

Rules:
- Check every clause. Most clauses are fine; flag only clear matches.
- Watch the DO NOT FLAG cases: compliant clauses that look similar must not be flagged.
- "quote" must be copied character for character from the clause, 8 to 30 words.
- Answer with JSON only: {"flags":[{"clause":"c4","flag":"deposit_over_3","quote":"..."}]}
- If nothing matches, answer {"flags":[]}.`;
}

export const GENERIC_PROMPT = `You are an expert in German contract law. Find every clause in this contract that is likely invalid or unfair to the tenant or employee under German law.
For each one, copy the exact words from the contract as "quote" (8 to 30 words), explain the problem in one sentence as "note", and name the law.
Answer with JSON only: {"flags":[{"quote":"...","note":"...","law":"..."}]}`;

const READ_PROMPT =
  "Transcribe this page of a German contract exactly, word for word, keeping paragraph breaks and § numbering. Output only the text.";

// ---- pipeline ---------------------------------------------------------------

export type Mode = "catalog" | "generic";

export async function checkContract(input: {
  text?: string;
  images?: string[];
  reader?: ModelRef;
  checker?: ModelRef;
  mode?: Mode;
  type?: ContractType;
}): Promise<CheckResult> {
  const t0 = Date.now();
  const steps: CheckResult["steps"] = [];
  const checker = input.checker ?? MODELS.checker;
  const mode = input.mode ?? "catalog";

  // Until a Token Factory key is set, photos are read by the baseline model.
  const reader = input.reader ?? (hasTokenFactory() ? MODELS.reader : fallbackModel());
  let text = input.text ?? "";
  if (input.images?.length) {
    const pages = await Promise.all(
      input.images.map((img) =>
        complete(reader, READ_PROMPT, [{ type: "image", dataUrl: img }, { type: "text", text: "Transcribe." }], {
          maxTokens: 6000,
        }),
      ),
    );
    for (const p of pages)
      steps.push({ step: "read", model: p.model, ms: p.ms, usage: p.usage, usd: cost(reader, p.usage) });
    text = [text, ...pages.map((p) => p.text)].filter(Boolean).join("\n\n");
  }

  const masked = maskPii(text);
  const type = input.type ?? detectType(masked);
  const clauses = splitClauses(masked);
  const system = mode === "catalog" ? catalogPrompt(type) : GENERIC_PROMPT;
  // Long contracts are checked in parts side by side; the benchmark contracts fit in one part.
  const parts = chunkClauses(clauses);
  const results = await Promise.all(
    parts.map((p) =>
      completeJson<{ flags?: Flag[] }>(checker, system, [{ type: "text", text: p.map((c) => `[${c.id}] ${c.text}`).join("\n\n") }], 4000),
    ),
  );
  let raw: Flag[] = [];
  // An unreadable answer fails the check: reporting it as "nothing found" would be a false all-clear.
  for (const { out, res } of results) {
    steps.push({ step: "check", model: res.model, ms: res.ms, usage: res.usage, usd: cost(checker, res.usage) });
    if (!Array.isArray(out?.flags)) throw new UserError("The model's answer came back incomplete. Please try again.", 502);
    raw = raw.concat(out.flags.filter((f) => f && typeof f === "object"));
  }

  const flags: Flag[] = [];
  const dropped: Flag[] = [];
  const seen = new Set<string>();
  for (const f of raw) {
    const clause = locateQuote(String(f.quote ?? ""), clauses, f.clause);
    const flagOk = mode === "generic" || (f.flag && BY_ID[f.flag]?.type === type);
    const key = `${clause}:${mode === "catalog" ? f.flag : ""}`;
    if (!clause || !flagOk) dropped.push(f);
    else if (!seen.has(key)) {
      seen.add(key);
      flags.push({ ...f, clause, flag: mode === "catalog" ? (f.flag ?? null) : null });
    }
  }

  return {
    type,
    clauses,
    flags,
    dropped,
    transcript: masked,
    steps,
    ms: Date.now() - t0,
    usd: steps.reduce((s, x) => s + x.usd, 0),
  };
}
