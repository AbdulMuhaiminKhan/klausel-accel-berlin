import { CONFIGS } from "@/lib/configs";
import { DATASET } from "@/lib/dataset";
import { evalOne } from "@/lib/runEval";

export const maxDuration = 300;

export async function POST(req: Request) {
  const { id, config } = (await req.json()) as { id: string; config: string };
  const c = DATASET.find((x) => x.id === id);
  if (!c || !CONFIGS[config]) return Response.json({ error: "unknown contract or config" }, { status: 400 });
  return Response.json(await evalOne(c, config));
}
