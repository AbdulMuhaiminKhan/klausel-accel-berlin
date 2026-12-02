import { DATASET } from "@/lib/dataset";
import { CONFIGS } from "@/lib/configs";

export async function GET() {
  return Response.json({
    contracts: DATASET.map(({ id, type, title, text, gold }) => ({ id, type, title, text, gold })),
    configs: Object.fromEntries(Object.entries(CONFIGS).map(([k, v]) => [k, { label: v.label, model: v.checker.model, mode: v.mode }])),
  });
}
