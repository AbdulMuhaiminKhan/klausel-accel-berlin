import { legalQa } from "@/lib/assistant";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (!b?.question?.trim()) return Response.json({ error: "Ask a question first." }, { status: 400 });
    return Response.json(await legalQa(String(b.question).slice(0, 1000), b.history ?? []));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
