import { letter } from "@/lib/assistant";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (!Array.isArray(b?.clauses) || (!b?.flags?.length && !b?.points?.length)) return Response.json({ error: "Pick at least one point to raise." }, { status: 400 });
    return Response.json(await letter({ type: b.type, clauses: b.clauses, flags: b.flags ?? [], points: Array.isArray(b.points) ? b.points.slice(0, 15) : [], proposals: Array.isArray(b.proposals) ? b.proposals.slice(0, 10) : [] }, b.stage === "after" ? "after" : "before"));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
