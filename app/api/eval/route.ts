import { checkContract } from "@/lib/check";
import { CONFIGS } from "@/lib/configs";
import { DATASET } from "@/lib/dataset";
import { scoreRun } from "@/lib/score";

export const maxDuration = 300;

export async function POST(req: Request) {
  const { id, config } = (await req.json()) as { id: string; config: string };
  const c = DATASET.find((x) => x.id === id);
  const cfg = CONFIGS[config];
  if (!c || !cfg) return Response.json({ error: "unknown contract or config" }, { status: 400 });
  try {
    const r = await checkContract({ text: c.text, checker: cfg.checker, mode: cfg.mode });
    return Response.json(scoreRun(c, r));
  } catch (e) {
    return Response.json({ id, tp: 0, fn: 0, fp: 0, trapsFlagged: 0, traps: 0, rightType: 0, dropped: 0, ms: 0, usd: 0, error: (e as Error).message });
  }
}
