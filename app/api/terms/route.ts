import { terms } from "@/lib/assistant";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (!Array.isArray(b?.clauses)) return Response.json({ error: "Missing contract." }, { status: 400 });
    return Response.json(await terms({ type: b.type, clauses: b.clauses, flags: b.flags ?? [] }));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
