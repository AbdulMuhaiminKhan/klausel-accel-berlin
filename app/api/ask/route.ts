import { ask } from "@/lib/assistant";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (!b?.question?.trim() || !Array.isArray(b?.clauses)) return Response.json({ error: "Missing question or contract." }, { status: 400 });
    return Response.json(await ask({ type: b.type, clauses: b.clauses, flags: b.flags ?? [] }, String(b.question).slice(0, 1000), b.history ?? []));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
