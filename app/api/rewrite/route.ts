import { rewrite } from "@/lib/assistant";

export const maxDuration = 90;

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (!Array.isArray(b?.clauses) || typeof b?.clause !== "string" || !b?.issue?.title)
      return Response.json({ error: "Pick a clause to rewrite." }, { status: 400 });
    return Response.json(await rewrite({ type: b.type, clauses: b.clauses, flags: [] }, b.clause, b.issue));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
