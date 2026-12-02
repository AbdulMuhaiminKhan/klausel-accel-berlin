// The legal helper: answers questions about one contract and drafts a letter
// asking for changes. It sees only the masked clauses and the verified flags.
import { BY_ID, type ContractType, TYPE_NAMES } from "./catalog";
import type { Clause } from "./check";
import { complete, completeJson, cost, fallbackModel, hasTokenFactory, MODELS, parseJson } from "./llm";

export const helperModel = () => (hasTokenFactory() ? MODELS.checker : fallbackModel());

type Point = { clause: string; title: string; quote: string; ask: string; law?: string };
type Ctx = { type: ContractType; clauses: Clause[]; flags: { clause: string; flag: string | null }[]; points?: Point[] };

function context({ type, clauses, flags }: Ctx) {
  const flagged = flags
    .map((f) => {
      const info = f.flag ? BY_ID[f.flag] : null;
      return info ? `- [${f.clause}] ${info.title} (${info.law}): ${info.why}` : null;
    })
    .filter(Boolean)
    .join("\n");
  return `Contract type: ${TYPE_NAMES[type]}

Clauses:
${clauses.map((c) => `[${c.id}] ${c.text}`).join("\n")}

Red flags already verified:
${flagged || "- none"}`;
}

const ASK_SYSTEM = `You are Klausel, a careful legal orientation assistant for people in Germany who signed or are about to sign a contract.
Answer the user's question about THIS contract in the language the user writes in, in plain words, in at most 150 words.
Rules:
- Base every statement about the contract on its clauses and cite them like [c4]. Never invent clauses.
- You may explain general German consumer, tenancy and employment rules, but say "usually" where details depend on the case.
- If the answer depends on facts you don't have, say which facts.
- For decisions with money or deadlines at stake, suggest checking with a Mieterverein, a trade union, a consumer advice centre (Verbraucherzentrale) or a lawyer.
- Never claim to be a lawyer. This is orientation, not legal advice.
Answer with JSON only: {"answer":"...","cites":["c4"]}`;

export async function ask(ctx: Ctx, question: string, history: { role: "user" | "assistant"; text: string }[]) {
  const m = helperModel();
  const convo = history
    .slice(-6)
    .map((h) => `${h.role === "user" ? "User" : "Klausel"}: ${h.text}`)
    .join("\n");
  const res = await complete(
    m,
    ASK_SYSTEM,
    [{ type: "text", text: `${context(ctx)}\n\nConversation so far:\n${convo || "(none)"}\n\nUser question: ${question}` }],
    { json: true, maxTokens: 1500 },
  );
  let out: { answer: string; cites?: string[] } = { answer: res.text, cites: [] };
  try {
    out = parseJson(res.text);
  } catch {}
  const ids = new Set(ctx.clauses.map((c) => c.id));
  const cites = (out.cites ?? []).filter((c) => ids.has(c));
  return { answer: out.answer, cites, model: res.model, ms: res.ms, usd: cost(m, res.usage) };
}

const LETTER_SYSTEM = `You write short, polite, firm letters in German for a consumer, tenant or employee who asks the other party to change or delete invalid contract clauses before or after signing.
Use only the clauses and legal sources given. Do not threaten. Use placeholders like [Ihr Name], [Adresse], [Datum].
Answer with JSON only: {"subject":"...","german":"the full letter in German","english":"a faithful English translation"}`;

export async function letter(ctx: Ctx, stage: "before" | "after") {
  const picked = (ctx.points ?? [])
    .map((p) => `- [${p.clause}] ${p.title}${p.law ? ` (${p.law})` : ""}: "${p.quote}". Request: ${p.ask}`)
    .join("\n");
  const m = helperModel();
  const { out, res } = await completeJson<{ subject: string; german: string; english: string }>(
    m,
    LETTER_SYSTEM,
    [
      {
        type: "text",
        text: `${context(ctx)}\n\nThe user has ${stage === "before" ? "NOT signed yet and asks for changes before signing" : "already signed and points out that these clauses are invalid"}. Address every red flag above, quote the clause briefly, name the legal source, and say what should replace it.${
          picked
            ? `\n\nAlso raise these points the user picked from the wider review, one numbered paragraph each, as questions or requests for written clarification (not as accusations), citing the section number from the clause:\n${picked}`
            : ""
        }`,
      },
    ],
    3000,
  );
  return { ...out, model: res.model, ms: res.ms, usd: cost(m, res.usage) };
}

const TERMS_SYSTEM = `Extract the key terms of this German contract for the person who signs it. Use only what the clauses say.
Answer with JSON only:
{"items":[{"label":"Notice period","value":"3 months to the end of a month","clause":"c7"}],
 "money":[{"label":"Monthly rent (net cold)","value":"850 EUR","clause":"c3"}],
 "dates":[{"label":"Start","value":"01.05.2027","clause":"c2"}]}
Labels in English, short. Values short, numbers copied exactly. 3 to 6 items, up to 5 money lines, up to 4 dates. Every entry cites the clause id it comes from. Leave out what the contract does not say.`;

type Term = { label: string; value: string; clause: string };

export async function terms(ctx: Ctx) {
  const m = helperModel();
  const { out, res } = await completeJson<{ items?: Term[]; money?: Term[]; dates?: Term[] }>(m, TERMS_SYSTEM, [{ type: "text", text: context(ctx) }], 1500);
  const byId = new Map(ctx.clauses.map((c) => [c.id, c.text]));
  // Keep an entry only if its clause exists and every number in it appears in that clause.
  const ok = (t: Term) => {
    const text = byId.get(t.clause);
    if (!text || !t.value) return false;
    const nums = String(t.value).match(/\d+(?:[.,]\d+)*/g) ?? [];
    return nums.every((n) => text.includes(n));
  };
  const clean = (xs?: Term[]) => (xs ?? []).filter(ok).slice(0, 6);
  return { items: clean(out.items), money: clean(out.money), dates: clean(out.dates), model: res.model, usd: cost(m, res.usage) };
}

// ---- compare two contracts ----------------------------------------------------

const COMPARE_SYSTEM = `You compare two German contracts of the same kind for the person choosing between them.
Use only the clauses and red flags given. Cite clauses as A:c4 or B:c7.
Answer with JSON only: {"winner":"A"|"B"|"tie","summary":"2-3 sentences in plain English","differences":[{"topic":"Deposit","a":"...","b":"...","better":"A"|"B"|"same"}]}
Give 3 to 6 differences that matter most (money, term, notice, risky clauses). Values short, numbers copied exactly.`;

export async function compare(a: Ctx, b: Ctx) {
  const m = helperModel();
  const { out, res } = await completeJson<{
    winner: "A" | "B" | "tie";
    summary: string;
    differences: { topic: string; a: string; b: string; better: "A" | "B" | "same" }[];
  }>(m, COMPARE_SYSTEM, [{ type: "text", text: `=== Contract A ===\n${context(a)}\n\n=== Contract B ===\n${context(b)}` }], 2000);
  return { ...out, differences: (out.differences ?? []).slice(0, 6), model: res.model, usd: cost(m, res.usage) };
}

// ---- general legal questions ----------------------------------------------------

const QA_SYSTEM = `You are Klausel, a legal orientation assistant for people in Germany. You ONLY answer questions about German residential tenancy (Mietrecht), employment (Arbeitsrecht) and consumer subscription contracts (gym, mobile, internet, streaming).
If the question is about anything else (criminal law, immigration status, tax, family law, another country, or not legal at all), set "inScope": false and say briefly what kind of help to look for instead.
Rules:
- Answer in the user's language, plain words, at most 170 words.
- Prefer the reference rules below; cite their ids in "rules" when you rely on them. Name the statute (e.g. § 551 BGB) only if you are sure.
- Say "usually" where it depends on the case, and name the facts that would change the answer.
- End with where to get binding help: Mieterverein, trade union, Verbraucherzentrale or a lawyer.
- Never claim to be a lawyer. Orientation, not legal advice.
Answer with JSON only: {"inScope":true,"answer":"...","rules":["deposit_over_3"]}

Reference rules:
`;

export async function legalQa(question: string, history: { role: "user" | "assistant"; text: string }[]) {
  const { CATALOG } = await import("./catalog");
  const m = helperModel();
  const ref = CATALOG.map((f) => `- ${f.id} [${f.type}] ${f.title}: ${f.why} (${f.law})`).join("\n");
  const convo = history
    .slice(-6)
    .map((h) => `${h.role === "user" ? "User" : "Klausel"}: ${h.text}`)
    .join("\n");
  const res = await complete(m, QA_SYSTEM + ref, [{ type: "text", text: `${convo ? `Conversation so far:\n${convo}\n\n` : ""}Question: ${question}` }], {
    json: true,
    maxTokens: 1500,
  });
  let out: { inScope?: boolean; answer: string; rules?: string[] } = { answer: res.text };
  try {
    out = parseJson(res.text);
  } catch {}
  const rules = (out.rules ?? [])
    .map((id) => BY_ID[id])
    .filter(Boolean)
    .map((f) => ({ id: f.id, title: f.title, law: f.law }));
  return { inScope: out.inScope !== false, answer: out.answer, rules, model: res.model, usd: cost(m, res.usage) };
}
