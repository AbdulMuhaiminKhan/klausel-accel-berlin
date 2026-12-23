// Limits, budgets and input checks, run through the real route handlers against stand-in servers.
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";

type Json = Record<string, any>;
let model: Server, redis: Server;
let modelCalls: Json[] = [];
let answer: () => { status?: number; content?: string; usage?: Json } = () => ({});
const counters = new Map<string, number>();
let redisUp = true;
const env = process.env as Record<string, string | undefined>;

const serve = (handle: (body: any) => { status: number; body: unknown }) =>
  new Promise<Server>((done) => {
    const s = createServer(async (req, res) => {
      let raw = "";
      for await (const c of req) raw += c;
      const r = handle(raw ? JSON.parse(raw) : null);
      res.writeHead(r.status, { "Content-Type": "application/json" }).end(JSON.stringify(r.body));
    }).listen(0, "127.0.0.1", () => done(s));
  });
const url = (s: Server) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`;

before(async () => {
  model = await serve((body) => {
    modelCalls.push(body);
    const a = answer();
    if (a.status) return { status: a.status, body: { error: "SECRET contract text" } };
    return { status: 200, body: { choices: [{ message: { content: a.content ?? '{"flags":[]}' } }], usage: a.usage ?? { prompt_tokens: 1000, completion_tokens: 100 } } };
  });
  redis = await serve((cmds: string[][]) => {
    if (!redisUp) return { status: 500, body: {} };
    return {
      status: 200,
      body: cmds.map(([cmd, key, by]) => {
        if (cmd !== "INCRBYFLOAT") return { result: 1 };
        counters.set(key, (counters.get(key) ?? 0) + Number(by));
        return { result: String(counters.get(key)) };
      }),
    };
  });
  env.TF_API_KEY = "test";
  env.TF_BASE_URL = url(model);
  env.UPSTASH_REDIS_REST_TOKEN = "test";
});
after(() => {
  model.close();
  redis.close();
});

let visitor = 0;
beforeEach(() => {
  visitor++; // a new address for each test
  modelCalls = [];
  counters.clear();
  redisUp = true;
  answer = () => ({});
  env.UPSTASH_REDIS_REST_URL = url(redis);
  env.DAILY_BUDGET_USD = "5";
  env.VISITOR_DAILY_BUDGET_USD = "1";
});

const call = async (route: string, body: unknown, ip = `203.0.113.${visitor}`) => {
  const { POST } = await import(`../app/api/${route}/route`);
  const res: Response = await POST(
    new Request("http://localhost/", { method: "POST", headers: { "x-forwarded-for": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }),
  );
  return { status: res.status, retry: res.headers.get("retry-after"), body: (await res.json()) as Json };
};
const lease = "Mietvertrag\n\n§ 1 Die Wohnung wird vermietet.\n\n§ 2 Die Kaution beträgt vier Nettokaltmieten.";
const contract = { type: "rental", clauses: [{ id: "c1", text: "§ 2 Die Kaution beträgt vier Nettokaltmieten." }], flags: [] };

test("a visitor is stopped at the limit, others are not", async () => {
  for (let i = 0; i < 20; i++) assert.equal((await call("check", { text: lease })).status, 200);
  const over = await call("check", { text: lease });
  assert.equal(over.status, 429);
  assert.match(over.body.error, /try again in/);
  assert.ok(Number(over.retry) > 0);
  assert.equal(modelCalls.length, 20);
  assert.equal((await call("check", { text: lease }, "198.51.100.1")).status, 200);
});

test("limits still hold without a shared store, and when it is down", async () => {
  for (const setup of [() => (env.UPSTASH_REDIS_REST_URL = ""), () => (redisUp = false)]) {
    setup();
    visitor += 100;
    for (let i = 0; i < 20; i++) assert.equal((await call("terms", contract)).status, 200);
    assert.equal((await call("terms", contract)).status, 429);
    env.UPSTASH_REDIS_REST_URL = url(redis);
  }
});

test("spending is recorded and the visitor's daily allowance ends it", async () => {
  answer = () => ({ usage: { prompt_tokens: 2_000_000, completion_tokens: 0 } }); // $0.60
  assert.equal((await call("check", { text: lease })).status, 200);
  assert.equal((await call("check", { text: lease })).status, 200);
  const spent = [...counters].filter(([k]) => k.startsWith("klausel:usd:")).map(([, v]) => v);
  assert.deepEqual(spent.map((v) => v.toFixed(2)), ["1.20", "1.20"]);
  const over = await call("check", { text: lease });
  assert.equal(over.status, 429);
  assert.match(over.body.error, /allowance/);
  assert.equal(modelCalls.length, 2);
});

test("a budget of 0 switches every AI route off", async () => {
  env.DAILY_BUDGET_USD = "0";
  for (const route of ["check", "review", "terms", "ask", "qa", "letter", "rewrite", "compare", "eval"]) {
    const r = await call(route, {});
    assert.equal(r.status, 503, route);
    assert.match(r.body.error, /switched off/);
  }
  assert.equal((await call("check", { text: lease })).status, 503);
  assert.equal(modelCalls.length, 0);
});

test("live checks stop after the last day, and an unreadable date stops them too", async () => {
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  try {
    for (const [until, status] of [[day(0), 200], [day(5), 200], ["", 200], [day(-1), 503], ["21.01.2027", 503], ["2027-13-45", 503]] as const) {
      env.LIVE_CHECKS_UNTIL = until;
      assert.equal((await call("check", { text: lease })).status, status, until);
    }
    assert.equal(modelCalls.length, 3);
  } finally {
    delete env.LIVE_CHECKS_UNTIL;
  }
});

test("the site budget stops every visitor once it is spent", async () => {
  env.DAILY_BUDGET_USD = "0.5";
  answer = () => ({ usage: { prompt_tokens: 2_000_000, completion_tokens: 0 } }); // $0.60
  assert.equal((await call("check", { text: lease })).status, 200);
  const other = await call("terms", contract, "198.51.100.7");
  assert.equal(other.status, 429);
  assert.match(other.body.error, /budget for today/);
  assert.equal(modelCalls.length, 1);
});

test("with live checks off, every sample shows its labels without a model", async () => {
  env.DAILY_BUDGET_USD = "0";
  const { GET } = await import("../app/api/dataset/route");
  const { samples, contracts } = (await (await GET()).json()) as Json;
  const gold = new Map(contracts.map((c: Json) => [c.id, c.gold.filter((g: Json) => g.label && g.label !== "trap").map((g: Json) => g.label)]));
  gold.set("GYM", ["sub_initial_term_over_24", "sub_auto_renew_fixed", "sub_notice_over_1_month", "sub_strict_form", "sub_no_extraordinary_exit", "sub_unilateral_price_change"]);
  gold.set("MOBIL", []);
  assert.equal(samples.length, 8);
  for (const s of samples) {
    const r = await call("check", { text: s.text, type: s.type });
    assert.equal(r.status, 200, s.id);
    assert.equal(r.body.saved, true);
    assert.deepEqual(r.body.flags.map((f: Json) => f.flag), gold.get(s.id), s.id);
    for (const f of r.body.flags) assert.ok(f.info?.title && f.clauseText.includes(f.quote), s.id);
  }
  assert.equal(modelCalls.length, 0);
  env.DAILY_BUDGET_USD = "5";
  assert.equal((await call("check", { text: samples[0].text })).body.saved, undefined); // live again
  assert.equal(modelCalls.length, 1);
});

test("every unreadable answer is paid for, retried once, and never reported as all clear", async () => {
  answer = () => ({ content: '{"flags":[{"clau' });
  const r = await call("check", { text: lease });
  assert.equal(r.status, 502);
  assert.match(r.body.error, /incomplete/);
  assert.equal(modelCalls.length, 2);
  const spent = [...counters].find(([k]) => k.startsWith("klausel:usd:"))![1];
  assert.ok(Math.abs(spent - 2 * (1000 * 0.3 + 100 * 0.9) / 1e6) < 1e-9);
});

test("callers cannot pick the model", async () => {
  await call("check", { text: lease, config: "claude" });
  assert.match(modelCalls[0].model, /Nemotron/);
});

test("closed baselines and unknown setups do not run live in production", async () => {
  const { canRunLive } = await import("../lib/configs");
  const was = env.NODE_ENV;
  env.NODE_ENV = "production";
  try {
    assert.equal(canRunLive("nemotron"), true);
    for (const name of ["claude", "claude-direct", "claude-photo", "openai", "openai-direct", "constructor"]) assert.equal(canRunLive(name), false, name);
    assert.equal((await call("eval", { id: "R01", config: "claude" })).status, 400);
    env.ALLOW_CLOSED_EVAL = "1";
    assert.equal(canRunLive("claude"), true);
  } finally {
    env.NODE_ENV = was;
    delete env.ALLOW_CLOSED_EVAL;
  }
});

test("bad and oversized input never reaches a model", async () => {
  const cases: [string, unknown, number][] = [
    ["check", "not json", 400],
    ["check", "[]", 400],
    ["check", {}, 400],
    ["check", { text: "x".repeat(200_001) }, 413],
    ["check", "x".repeat(4_600_000), 413],
    ["check", { text: lease, type: "constructor" }, 400],
    ["check", { images: ["https://example.com/a.png"] }, 400],
    ["check", { images: Array(7).fill("data:image/png;base64,AAAA") }, 400],
    ["review", { type: "rental", clauses: [] }, 400],
    ["review", { type: "rental", clauses: [{ id: "c1", text: "x".repeat(200_001) }] }, 413],
    ["ask", { ...contract, question: " " }, 400],
    ["ask", { ...contract, clauses: [{ id: "c1", text: { a: 1 } }], question: "?" }, 400],
    ["compare", { a: contract }, 400],
    ["rewrite", { ...contract, clause: "c1" }, 400],
    ["letter", contract, 400],
  ];
  for (const [route, body, status] of cases) assert.equal((await call(route, body)).status, status, `${route} ${JSON.stringify(body).slice(0, 80)}`);
  assert.equal(modelCalls.length, 0);
});

test("a photo in the request is accepted", async () => {
  answer = () => ({ content: modelCalls.length === 1 ? lease : '{"flags":[]}' });
  const r = await call("check", { images: ["data:image/jpeg;base64,AAAA"] });
  assert.equal(r.status, 200);
  assert.equal(r.body.clauses.length, 2);
});

test("provider errors are not shown to visitors", async () => {
  answer = () => ({ status: 401 });
  const r = await call("check", { text: lease });
  assert.equal(r.status, 500);
  assert.doesNotMatch(JSON.stringify(r.body), /SECRET|Token Factory|401/);
  const e = await call("eval", { id: "R01", config: "nemotron" });
  assert.doesNotMatch(JSON.stringify(e.body), /SECRET|Token Factory|401/);
});

test("a busy provider is tried again, then reported as busy", async () => {
  answer = () => (modelCalls.length === 1 ? { status: 529 } : {});
  assert.equal((await call("check", { text: lease })).status, 200);
  assert.equal(modelCalls.length, 2);
  modelCalls = [];
  answer = () => ({ status: 529 });
  const r = await call("check", { text: lease });
  assert.equal(r.status, 503);
  assert.match(r.body.error, /overloaded/);
  assert.doesNotMatch(JSON.stringify(r.body), /SECRET|529/);
  assert.equal(modelCalls.length, 3);
});

test("contact details typed into a question are masked", async () => {
  answer = () => ({ content: '{"answer":"ok"}' });
  await call("ask", { ...contract, question: "Can I write to anna@example.com?", history: [{ role: "user", text: "Call +49 (0)30 1234567" }] });
  const sent = JSON.stringify(modelCalls[0]);
  assert.doesNotMatch(sent, /anna@example|1234567/);
  assert.ok(sent.includes("[E-MAIL]") && sent.includes("[PHONE]"));
});

test("an IPv6 household counts as one visitor", async () => {
  const { visitorAddress } = await import("../lib/limits");
  const at = (ip: string) => visitorAddress(new Headers({ "x-forwarded-for": ip }));
  assert.equal(at("2001:db8:1:2::1"), at("2001:0db8:1:2:ffff:1:2:3"));
  assert.notEqual(at("2001:db8:1:2::1"), at("2001:db8:1:3::1"));
  assert.equal(at("2001:db8::1"), "2001:db8:0:0");
  assert.equal(at("::ffff:203.0.113.9"), at("203.0.113.9"));
  assert.equal(at("203.0.113.9, 10.0.0.1"), "203.0.113.9");
});

test("calendar dates of the wrong type are refused, not a crash", async () => {
  assert.equal((await call("remind", { dates: [{ label: 1, value: 2 }, null] })).status, 400);
});

test("an answer without a flag list is an error, not an all clear", async () => {
  answer = () => ({ content: '[{"clause":"c2","flag":"deposit_over_3","quote":"Die Kaution beträgt vier Nettokaltmieten"}]' });
  assert.equal((await call("check", { text: lease })).status, 502);
});

test("a partly failed review says so and is never called standard", async () => {
  answer = () => (modelCalls.length === 1 ? { status: 500 } : { content: '{"points":[]}' });
  const clauses = ["c1", "c2"].map((id) => ({ id, text: "Der Mieter zahlt. ".repeat(500) }));
  const r = await call("review", { type: "rental", clauses });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.parts, r.body.unread, r.body.verdict], [2, 1, "caution"]);
});

test("masking the longest allowed text stays fast", async () => {
  const { maskPii } = await import("../lib/check");
  const { MAX_TEXT } = await import("../lib/input");
  for (const text of ["a".repeat(MAX_TEXT), "a@" + "b".repeat(MAX_TEXT), "0".repeat(MAX_TEXT)]) {
    const t = Date.now();
    maskPii(text);
    assert.ok(Date.now() - t < 1000);
  }
});

test("the wider review is told which clauses of this contract type are usually lawful", async () => {
  const { CATALOG } = await import("../lib/catalog");
  answer = () => ({ content: '{"points":[]}' });
  await call("review", { type: "rental", clauses: [{ id: "c1", text: "Schönheitsreparaturen im Allgemeinen alle fünf Jahre." }] });
  const prompt = JSON.stringify(modelCalls[0].messages);
  for (const r of CATALOG) assert.equal(prompt.includes(JSON.stringify(r.notFlag).slice(1, -1)), r.type === "rental", r.id);
});
