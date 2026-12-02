import { letter } from "@/lib/assistant";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (!Array.isArray(b?.clauses) || !b?.flags?.length) return Response.json({ error: "No red flags to write about." }, { status: 400 });
    return Response.json(await letter({ type: b.type, clauses: b.clauses, flags: b.flags }, b.stage === "after" ? "after" : "before"));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
