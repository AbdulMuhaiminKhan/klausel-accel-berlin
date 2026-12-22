// Model calls. Open models run on Nebius Token Factory (OpenAI-compatible API).
// Claude is only used as the closed-model baseline in the comparison.
import Anthropic from "@anthropic-ai/sdk";
import { UserError } from "./errors";
import { recordSpend } from "./limits";

export type Usage = { inputTokens: number; outputTokens: number };
export type LlmResult = { text: string; usage: Usage; ms: number; model: string };

export type ModelRef = {
  provider: "tokenfactory" | "anthropic" | "openai";
  model: string;
  priceIn: number; // USD per 1M input tokens
  priceOut: number; // USD per 1M output tokens
};

const num = (v: string | undefined, d: number) => (v ? Number(v) : d);

// Model ids are set by environment so they can match the live Token Factory list.
// Default prices: Token Factory list prices read 2 Dec 2026 (Nemotron 3.5 Super VL $0.30/$0.90,
// DeepSeek V4.1 Flash $0.30/$1.20 per 1M tokens) and Claude Opus 5.5 at $4/$20.
export const MODELS = {
  reader: {
    provider: "tokenfactory",
    model: process.env.TF_VISION_MODEL || "nvidia/Nemotron-3.5-Super-VL",
    priceIn: num(process.env.TF_VISION_PRICE_IN, 0.3),
    priceOut: num(process.env.TF_VISION_PRICE_OUT, 0.9),
  },
  checker: {
    provider: "tokenfactory",
    model: process.env.TF_CHECK_MODEL || process.env.TF_VISION_MODEL || "nvidia/Nemotron-3.5-Super-VL",
    priceIn: num(process.env.TF_CHECK_PRICE_IN, 0.3),
    priceOut: num(process.env.TF_CHECK_PRICE_OUT, 0.9),
  },
  alt: {
    provider: "tokenfactory",
    model: process.env.TF_ALT_MODEL || "deepseek-ai/DeepSeek-V4.1-Flash-1017",
    priceIn: num(process.env.TF_ALT_PRICE_IN, 0.3),
    priceOut: num(process.env.TF_ALT_PRICE_OUT, 1.2),
  },
  baseline: {
    provider: "anthropic",
    model: process.env.BASELINE_MODEL || "claude-opus-5-5",
    priceIn: num(process.env.BASELINE_PRICE_IN, 4),
    priceOut: num(process.env.BASELINE_PRICE_OUT, 20),
  },
  openai: {
    provider: "openai",
    model: process.env.OPENAI_MODEL || "gpt-5",
    priceIn: num(process.env.OPENAI_PRICE_IN, 1.25),
    priceOut: num(process.env.OPENAI_PRICE_OUT, 10),
  },
} satisfies Record<string, ModelRef>;

export const hasTokenFactory = () => Boolean(process.env.TF_API_KEY || process.env.NEBIUS_API_KEY);

// Model used when Nemotron is not connected yet: OpenAI first, then Claude.
export const fallbackModel = (): ModelRef => (process.env.OPENAI_API_KEY ? MODELS.openai : MODELS.baseline);

export const cost = (m: ModelRef, u: Usage) =>
  (u.inputTokens * m.priceIn + u.outputTokens * m.priceOut) / 1_000_000;

type Part = { type: "text"; text: string } | { type: "image"; dataUrl: string };

// A busy provider (529 "System is overloaded" at Token Factory, 503, 429) usually recovers within
// seconds, so wait and try again before giving up.
const BUSY = new Set([429, 503, 529]);
const RETRY_BASE_MS = [1000, 3000];

async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, init);
    if (!BUSY.has(res.status) || attempt >= RETRY_BASE_MS.length) return res;
    await res.body?.cancel();
    const asked = Number(res.headers.get("retry-after")) * 1000;
    const backoff = RETRY_BASE_MS[attempt] * (1 + Math.random());
    await new Promise((r) => setTimeout(r, asked > 0 ? Math.min(asked, 10_000) : backoff));
  }
}

type Options = { json?: boolean; maxTokens?: number };

// Every model call goes through here, so what it cost always counts towards the daily budget.
export async function complete(m: ModelRef, system: string, parts: Part[], opts: Options = {}): Promise<LlmResult> {
  const res = await callModel(m, system, parts, opts);
  await recordSpend(cost(m, res.usage));
  return res;
}

async function callModel(m: ModelRef, system: string, parts: Part[], opts: Options): Promise<LlmResult> {
  const t0 = Date.now();
  if (m.provider === "anthropic") return { ...(await anthropicCall(m, system, parts, opts)), ms: Date.now() - t0 };

  const isOpenAi = m.provider === "openai";
  const key = isOpenAi ? process.env.OPENAI_API_KEY : process.env.TF_API_KEY || process.env.NEBIUS_API_KEY;
  if (!key) throw new Error(isOpenAi ? "OPENAI_API_KEY is not set" : "TF_API_KEY is not set");
  const base = (
    isOpenAi ? "https://api.openai.com/v1" : process.env.TF_BASE_URL || "https://api.tokenfactory.nebius.com/v1"
  ).replace(/\/$/, "");
  const content = parts.map((p) =>
    p.type === "text" ? { type: "text", text: p.text } : { type: "image_url", image_url: { url: p.dataUrl } },
  );
  const body: Record<string, unknown> = {
    model: m.model,
    // OpenAI's reasoning models take max_completion_tokens and no temperature.
    // Nemotron may reason before answering, so it gets extra room too.
    ...(isOpenAi ? { max_completion_tokens: (opts.maxTokens ?? 4000) * 4 } : { temperature: 0, max_tokens: (opts.maxTokens ?? 4000) * 3 }),
    messages: [
      { role: "system", content: system },
      { role: "user", content },
    ],
  };
  if (opts.json) body.response_format = { type: "json_object" };
  const res = await fetchWithRetry(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  if (BUSY.has(res.status)) {
    console.error(`[llm] ${isOpenAi ? "OpenAI" : "Token Factory"} still answers ${res.status} after retries`);
    throw new UserError("The AI service is overloaded right now. Please try again in a few minutes.", 503);
  }
  if (!res.ok) throw new Error(`${isOpenAi ? "OpenAI" : "Token Factory"} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return {
    text: stripThinking(data.choices?.[0]?.message?.content ?? ""),
    usage: { inputTokens: data.usage?.prompt_tokens ?? 0, outputTokens: data.usage?.completion_tokens ?? 0 },
    ms: Date.now() - t0,
    model: m.model,
  };
}

async function anthropicCall(
  m: ModelRef,
  system: string,
  parts: Part[],
  opts: { maxTokens?: number },
): Promise<Omit<LlmResult, "ms">> {
  const client = new Anthropic({ baseURL: process.env.BASELINE_BASE_URL || "https://api.anthropic.com" });
  const content: Anthropic.ContentBlockParam[] = parts.map((p) => {
    if (p.type === "text") return { type: "text", text: p.text };
    const [, mediaType, data] = p.dataUrl.match(/^data:(image\/\w+);base64,(.*)$/) ?? [];
    return {
      type: "image",
      source: { type: "base64", media_type: mediaType as "image/png", data },
    };
  });
  const msg = await client.messages.create({
    model: m.model,
    max_tokens: opts.maxTokens ?? 8000,
    system,
    output_config: { effort: "medium" },
    messages: [{ role: "user", content }],
  } as Anthropic.MessageCreateParamsNonStreaming);
  const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return {
    text,
    usage: { inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens },
    model: m.model,
  };
}

// Some open models wrap their reasoning in <think> tags before the answer.
function stripThinking(text: string) {
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/^[\s\S]*<\/think>/, "").trim();
}

// Calls the model for a JSON answer; if the answer is cut off or not valid JSON, tries once more with more room.
export async function completeJson<T>(m: ModelRef, system: string, parts: Part[], maxTokens: number): Promise<{ out: T; res: LlmResult }> {
  const first = await complete(m, system, parts, { json: true, maxTokens });
  try {
    return { out: parseJson<T>(first.text), res: first };
  } catch {
    const second = await complete(m, system, parts, { json: true, maxTokens: maxTokens * 2 });
    // Both calls were paid for, so both count in the time and cost shown.
    const usage = { inputTokens: first.usage.inputTokens + second.usage.inputTokens, outputTokens: first.usage.outputTokens + second.usage.outputTokens };
    const res = { ...second, usage, ms: first.ms + second.ms };
    try {
      return { out: parseJson<T>(res.text), res };
    } catch {
      throw new UserError("The model's answer came back incomplete. Please try again.", 502);
    }
  }
}

export function parseJson<T>(text: string): T {
  const cleaned = stripThinking(text).replace(/^```(?:json)?\s*|\s*```$/g, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  return JSON.parse(start >= 0 ? cleaned.slice(start, end + 1) : cleaned) as T;
}
