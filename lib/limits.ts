// Limits for the public AI routes: requests per visitor, and dollars per day for one visitor and
// for the whole site. Counts live in Upstash Redis when it is configured, so every server instance
// shares them. Without it each instance counts on its own, which slows abuse but does not cap it.
import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, randomBytes } from "node:crypto";
import { UserError } from "./errors";

const HOUR = 3600;
const DAY = 86400;

export const LIMITS = {
  check: { max: 20, window: HOUR }, // comparing two offers uses two
  review: { max: 20, window: HOUR },
  terms: { max: 20, window: HOUR },
  letter: { max: 20, window: HOUR },
  compare: { max: 20, window: HOUR },
  rewrite: { max: 40, window: HOUR },
  question: { max: 40, window: HOUR }, // /api/ask and /api/qa together
  eval: { max: 120, window: DAY }, // four setups on all 30 benchmark contracts
  light: { max: 30, window: HOUR }, // routes that call another service but no model
} as const;
export type Bucket = keyof typeof LIMITS;

const dollars = (v: string | undefined, fallback: number) => {
  const n = v?.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
export const budgets = () => ({
  site: dollars(process.env.DAILY_BUDGET_USD, 5),
  visitor: dollars(process.env.VISITOR_DAILY_BUDGET_USD, 1),
});

// LIVE_CHECKS_UNTIL (such as 2027-01-21) is the last day, in UTC, on which live checks run. It keeps
// a prepaid credit from running into card charges. A date that can't be read counts as over.
const pastLastDay = () => {
  const day = process.env.LIVE_CHECKS_UNTIL?.trim();
  if (!day) return false;
  const end = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T23:59:59Z`) : NaN;
  return !(Date.now() <= end);
};

// The off switch: a budget of 0, or the last day has passed. Neither needs a counter, so it holds
// on every server instance.
export const liveChecksOff = () => budgets().site === 0 || budgets().visitor === 0 || pastLastDay();

// ---- counters ---------------------------------------------------------------

type Add = { key: string; by: number; ttl: number };

const memory = new Map<string, { value: number; expires: number }>();

function addInMemory(adds: Add[]): number[] {
  const now = Date.now();
  if (memory.size > 5000) for (const [k, v] of memory) if (v.expires <= now) memory.delete(k);
  return adds.map(({ key, by, ttl }) => {
    const old = memory.get(key);
    const entry = old && old.expires > now ? old : { value: 0, expires: now + ttl * 1000 };
    entry.value += by;
    memory.set(key, entry);
    return entry.value;
  });
}

const redis = () => ({
  url: (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").replace(/\/$/, ""),
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "",
});

// Adds to each counter and returns the new totals. Adding 0 reads a counter.
async function add(adds: Add[]): Promise<number[]> {
  // Always counted here too, so an outage of the shared store does not start from zero.
  const local = addInMemory(adds);
  const { url, token } = redis();
  if (!url || !token) return local;
  try {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(adds.flatMap(({ key, by, ttl }) => [["INCRBYFLOAT", key, String(by)], ["EXPIRE", key, String(ttl), "NX"]])),
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = (await res.json()) as { result?: unknown; error?: string }[];
    return adds.map((_, i) => {
      const n = Number(rows[i * 2]?.result ?? NaN);
      if (!Number.isFinite(n)) throw new Error("unexpected answer");
      return n;
    });
  } catch (e) {
    console.error("[limits] shared counter unavailable, using this instance only:", (e as Error).message);
    return local;
  }
}

// ---- who is asking ----------------------------------------------------------

// Vercel sets x-forwarded-for itself and drops what the client sent, so it can be trusted there.
// Behind another proxy, make sure that proxy overwrites the header too.
export function visitorAddress(headers: Headers): string {
  const ip = (headers.get("x-forwarded-for") ?? "").split(",")[0].trim().toLowerCase();
  const v4 = ip.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4) return v4[1];
  if (!ip.includes(":")) return "unknown";
  // One household usually holds a whole IPv6 /64, so count that as one visitor.
  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const gap = ip.includes("::") ? Math.max(0, 8 - left.length - right.length) : 0;
  return [...left, ...Array(gap).fill("0"), ...right].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}

// Addresses are stored only as a keyed hash, and every counter expires within a day.
const processSecret = randomBytes(16).toString("hex");
const visitorId = (headers: Headers) =>
  createHmac("sha256", redis().token || processSecret).update(visitorAddress(headers)).digest("hex").slice(0, 24);

// ---- the checks -------------------------------------------------------------

const today = () => new Date().toISOString().slice(0, 10);
const spendKeys = (visitor: string) => [`klausel:usd:${today()}`, `klausel:usd:${today()}:${visitor}`];
const untilTomorrow = () => DAY - (Math.floor(Date.now() / 1000) % DAY);

const wait = (seconds: number) => {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? "s" : ""}`;
  const hours = Math.ceil(minutes / 60);
  return `${hours} hour${hours > 1 ? "s" : ""}`;
};

// Counts this request and throws a 429 when the visitor is over the limit. Returns the visitor's id.
export async function countRequest(headers: Headers, bucket: Bucket): Promise<string> {
  const { max, window } = LIMITS[bucket];
  const visitor = visitorId(headers);
  const now = Math.floor(Date.now() / 1000);
  const [n] = await add([{ key: `klausel:req:${bucket}:${Math.floor(now / window)}:${visitor}`, by: 1, ttl: window }]);
  if (n > max) {
    const left = window - (now % window);
    throw new UserError(`You’ve reached the limit for this step. Please try again in ${wait(left)}.`, 429, left);
  }
  return visitor;
}

// Refuses new work once today's budget is spent. Calls already running still finish, so the real
// total can end slightly above the budget.
export async function checkBudget(visitor: string) {
  if (liveChecksOff()) throw new UserError("Live checks are switched off on this site. The built-in examples still work.", 503);
  const [site, own] = await add(spendKeys(visitor).map((key) => ({ key, by: 0, ttl: DAY })));
  const { site: siteMax, visitor: visitorMax } = budgets();
  const left = untilTomorrow();
  if (site >= siteMax) throw new UserError(`Klausel has used up its AI budget for today. Please try again in ${wait(left)}.`, 429, left);
  if (own >= visitorMax) throw new UserError(`You’ve used today’s free allowance. Please try again in ${wait(left)}.`, 429, left);
}

const current = new AsyncLocalStorage<string>();
export const asVisitor = <T>(visitor: string, run: () => Promise<T>) => current.run(visitor, run);

// Called after every model call. Does nothing outside a web request, such as in the benchmark scripts.
export async function recordSpend(usd: number) {
  const visitor = current.getStore();
  if (visitor && usd > 0) await add(spendKeys(visitor).map((key) => ({ key, by: usd, ttl: DAY })));
}
