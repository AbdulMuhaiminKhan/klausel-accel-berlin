// Checks what the browser sends before any of it reaches a model: types, sizes and masking.
import type { ContractType } from "./catalog";
import { type Clause, maskPii } from "./check";
import { UserError } from "./errors";

export const MAX_BODY_BYTES = 4_500_000; // Vercel refuses larger bodies anyway
export const MAX_TEXT = 200_000; // characters, about 60 dense pages
const MAX_CLAUSES = 4000;
const MAX_PAGES = 6;

export type Body = Record<string, unknown>;
const TOO_LONG = `This contract is too long. Klausel reads up to ${MAX_TEXT.toLocaleString("en-US")} characters at a time, so please split it.`;

export async function readBody(req: Request): Promise<Body> {
  const tooBig = () => new UserError("That upload is too large. Try fewer pages or smaller photos.", 413);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) throw tooBig();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (req.body)
    for await (const chunk of req.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > MAX_BODY_BYTES) throw tooBig();
      chunks.push(chunk);
    }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {}
  throw new UserError("Invalid request.");
}

const isObject = (v: unknown): v is Body => typeof v === "object" && v !== null;
const list = (v: unknown, max: number): Body[] => (Array.isArray(v) ? v.slice(0, max).filter(isObject) : []);
export const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export function contractType(v: unknown): ContractType {
  if (v === "rental" || v === "employment" || v === "subscription") return v;
  throw new UserError("Unknown contract type.");
}

export function contractText(v: unknown): string {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") throw new UserError("Invalid request.");
  if (v.length > MAX_TEXT) throw new UserError(TOO_LONG, 413);
  return v;
}

// Only images sent in the request itself: a web address here would make the model provider fetch it.
export function pageImages(v: unknown): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new UserError("Invalid request.");
  if (v.length > MAX_PAGES) throw new UserError(`At most ${MAX_PAGES} pages.`);
  for (const img of v)
    if (typeof img !== "string" || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(img))
      throw new UserError("Pages must be PNG, JPG or WebP images.");
  return v;
}

export function clauses(v: unknown): Clause[] {
  if (!Array.isArray(v) || !v.length) throw new UserError("Missing contract.");
  if (v.length > MAX_CLAUSES) throw new UserError(TOO_LONG, 413);
  let size = 0;
  return v.map((c) => {
    if (!isObject(c) || typeof c.id !== "string" || !/^c\d{1,5}$/.test(c.id) || typeof c.text !== "string") throw new UserError("Invalid request.");
    size += c.text.length;
    if (size > MAX_TEXT) throw new UserError(TOO_LONG, 413);
    return { id: c.id, text: maskPii(c.text) };
  });
}

export const context = (b: unknown) => {
  if (!isObject(b)) throw new UserError("Missing contract.");
  return {
    type: contractType(b.type),
    clauses: clauses(b.clauses),
    flags: list(b.flags, 200).map((f) => ({ clause: str(f.clause, 10), flag: str(f.flag, 60) || null })),
  };
};

export function question(v: unknown): string {
  const q = maskPii(str(v, 1000)).trim();
  if (!q) throw new UserError("Ask a question first.");
  return q;
}

export const history = (v: unknown) =>
  (Array.isArray(v) ? v.slice(-6).filter(isObject) : []).map((h) => ({
    role: h.role === "assistant" ? ("assistant" as const) : ("user" as const),
    text: maskPii(str(h.text, 3000)),
  }));

export const issue = (v: unknown) => {
  const i = isObject(v) ? v : {};
  const title = str(i.title, 300);
  if (!title) throw new UserError("Pick a clause to rewrite.");
  return { title, why: str(i.why, 1500), law: str(i.law, 300), ask: str(i.ask, 1000), quote: str(i.quote, 2000) };
};

export const points = (v: unknown) =>
  list(v, 15).map((p) => ({ clause: str(p.clause, 10), title: str(p.title, 300), quote: str(p.quote, 2000), ask: str(p.ask, 1000), law: str(p.law, 300) }));

export const proposals = (v: unknown) => list(v, 10).map((p) => ({ clause: str(p.clause, 10), german: str(p.german, 10_000) }));
