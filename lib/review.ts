// The wider review: beyond the 45-rule catalog, Nemotron reads the whole contract the way a
// tenant advisor would and lists every clause worth raising before signing. Long contracts are
// cut into parts that are reviewed in parallel. Each point must quote the contract; points whose
// quote is not found are dropped, the same verifier the catalog check uses.
import { CATALOG, type ContractType } from "./catalog";
import { chunkClauses, type Clause, locateQuote } from "./check";
import { completeJson, cost, type Usage } from "./llm";
import { helperModel } from "./assistant";
import { UserError } from "./errors";

export type Level = "high" | "medium" | "info";
export type ReviewPoint = { title: string; clause: string; quote: string; why: string; ask: string; law?: string; level: Level };
export type Review = {
  verdict: "clarify" | "caution" | "standard";
  points: ReviewPoint[];
  dropped: number;
  parts: number;
  unread: number; // parts whose review did not come back
  steps: { step: string; model: string; ms: number; usage: Usage; usd: number }[];
  ms: number;
  usd: number;
};

const PARTY: Record<ContractType, string> = { rental: "tenant", employment: "employee", subscription: "customer" };
const KIND: Record<ContractType, string> = {
  rental: "residential rental contract (Mietvertrag)",
  employment: "employment contract (Arbeitsvertrag)",
  subscription: "consumer subscription contract",
};
const TOPICS: Record<ContractType, string> = {
  rental:
    "rent and every way it can rise, operating and heating costs (what may be passed on under BetrKV), deposit, start and end dates, fixed terms and what ends the tenancy, notice periods, waivers of rent reduction or other statutory rights, cosmetic and other repairs, landlord access and keys, pets, guests and subletting, liability exclusions, handover and move-out, fees, language and form clauses",
  employment:
    "pay and overtime, working time, probation, notice periods, holiday, sick pay, non-compete and confidentiality, repayment clauses, cut-off (Ausschluss) periods, side jobs, transfer and place of work, liability",
  subscription:
    "minimum term, renewal, notice period and form, price changes, fees, pausing and moving, liability, data use",
};

// The catalog's own "do not flag" notes, so the wider review does not contradict the rule check.
const lawful = (type: ContractType) =>
  CATALOG.filter((r) => r.type === type)
    .map((r) => `- ${r.title}: ${r.notFlag}`)
    .join("\n");

const system = (type: ContractType, part: number, parts: number, today: string) => `You are a careful advisor reviewing a German ${KIND[type]} for the ${PARTY[type]}, like a Mieterverein or consumer advice centre would before the person signs.
This is part ${part} of ${parts} of the contract. Today is ${today}.
Go wider than obvious illegality. List every clause in this part that the ${PARTY[type]} should understand, question or negotiate. Look at: ${TOPICS[type]}. Also flag dates that are already in the past or inconsistent.
Levels:
- "high": likely invalid under German law, or could cost the ${PARTY[type]} significant money or the home/job.
- "medium": one-sided, vague or unusual; worth asking about or negotiating.
- "info": normal but important to know.
Rules:
- "quote": copied character for character from the clause, 8 to 30 words. The contract may be bilingual; quote either language.
- "title": 3 to 7 plain English words.
- "why": 1 to 2 plain English sentences. Say "may" or "likely" when it depends on facts.
- "law": the statute or court ruling only if you are sure (e.g. "§ 536 Abs. 4 BGB"), else "".
- "ask": one sentence the ${PARTY[type]} can ask or request in writing.
- The versions listed under "Usually lawful" are not "high" or "medium" on their own. Leave them out, or list them as "info" if they are important to know. Rate the clause higher only for something else it says, and name that in "why".
- At most 6 points for this part, most important first. Be brief. Skip boilerplate that is plainly fine.
Usually lawful:
${lawful(type)}
Answer with JSON only: {"points":[{"clause":"c12","level":"high","title":"...","quote":"...","why":"...","law":"","ask":"..."}]}
If nothing in this part is worth raising, answer {"points":[]}.`;

const RANK: Record<Level, number> = { high: 0, medium: 1, info: 2 };

export async function reviewContract(type: ContractType, clauses: Clause[]): Promise<Review> {
  const t0 = Date.now();
  const m = helperModel();
  const parts = chunkClauses(clauses, 10000);
  const today = new Date().toISOString().slice(0, 10);
  const runs = await Promise.all(
    parts.map((p, i) =>
      completeJson<{ points?: Partial<ReviewPoint>[] }>(
        m,
        system(type, i + 1, parts.length, today),
        [{ type: "text", text: p.map((c) => `[${c.id}] ${c.text}`).join("\n\n") }],
        2000,
      ).catch(() => null),
    ),
  );
  if (runs.every((r) => r === null)) throw new UserError("The wider review didn't come back. Please try again.", 502);

  const steps: Review["steps"] = [];
  const points: ReviewPoint[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  runs.forEach((r, i) => {
    if (!r) return;
    steps.push({ step: `review ${i + 1}/${parts.length}`, model: r.res.model, ms: r.res.ms, usage: r.res.usage, usd: cost(m, r.res.usage) });
    for (const p of r.out.points ?? []) {
      const clause = locateQuote(String(p.quote ?? ""), clauses, p.clause);
      const level: Level = p.level === "high" || p.level === "medium" ? p.level : "info";
      if (!clause || !p.title || !p.why) {
        dropped++;
        continue;
      }
      const key = `${clause}:${p.title.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      points.push({ title: p.title, clause, quote: String(p.quote), why: p.why, ask: p.ask ?? "", law: p.law || undefined, level });
    }
  });
  points.sort((a, b) => RANK[a.level] - RANK[b.level]);
  const highs = points.filter((p) => p.level === "high").length;
  const mediums = points.filter((p) => p.level === "medium").length;
  // The verdict follows from the verified points, not from the model's mood.
  // A contract that was only partly read never counts as standard.
  const unread = runs.filter((r) => r === null).length;
  const verdict = highs > 0 ? "clarify" : mediums > 0 || unread > 0 ? "caution" : "standard";
  return {
    verdict,
    points,
    dropped,
    parts: parts.length,
    unread,
    steps,
    ms: Date.now() - t0,
    usd: steps.reduce((s, x) => s + x.usd, 0),
  };
}
