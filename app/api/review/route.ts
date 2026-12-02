import { reviewContract } from "@/lib/review";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (!Array.isArray(b?.clauses) || !b.clauses.length) return Response.json({ error: "No clauses to review." }, { status: 400 });
    return Response.json(await reviewContract(b.type, b.clauses));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
