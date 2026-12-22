// The shared shell around every AI route: limits first, then input checks, then the work.
import { UserError } from "./errors";
import { type Body, readBody } from "./input";
import { asVisitor, type Bucket, checkBudget, countRequest } from "./limits";

export function errorResponse(e: unknown): Response {
  if (e instanceof UserError)
    return Response.json({ error: e.message }, { status: e.status, headers: e.retryAfter ? { "Retry-After": String(e.retryAfter) } : undefined });
  // Provider answers can repeat contract text, so production logs keep only the kind of error.
  const err = e as Error;
  const provider = String(err?.message).match(/^(Token Factory|OpenAI) \d{3}/)?.[0];
  console.error("[api]", process.env.NODE_ENV === "production" ? (provider ?? err?.name ?? "unknown error") : err);
  return Response.json({ error: "Something went wrong on our side. Please try again in a moment." }, { status: 500 });
}

export const aiRoute = (bucket: Bucket, run: (body: Body) => Promise<object>) => async (req: Request) => {
  try {
    const visitor = await countRequest(req.headers, bucket);
    await checkBudget(visitor);
    const body = await readBody(req);
    return Response.json(await asVisitor(visitor, () => run(body)));
  } catch (e) {
    return errorResponse(e);
  }
};
