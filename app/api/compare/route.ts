import { compare } from "@/lib/assistant";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const { a, b } = await req.json();
    if (!a?.clauses || !b?.clauses) return Response.json({ error: "Two checked contracts are needed." }, { status: 400 });
    return Response.json(await compare(a, b));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
