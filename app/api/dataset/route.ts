import { DATASET } from "@/lib/dataset";
import { canRunLive, CONFIGS } from "@/lib/configs";
import { EXTRA_SAMPLES } from "@/lib/samples";

export async function GET() {
  return Response.json({
    samples: [...EXTRA_SAMPLES, ...DATASET.slice(0, 3), ...DATASET.slice(15, 18)].map(({ id, type, title, text }) => ({ id, type, title, text })),
    contracts: DATASET.map(({ id, type, title, text, gold }) => ({ id, type, title, text, gold })),
    configs: Object.fromEntries(Object.entries(CONFIGS).map(([k, v]) => [k, { label: v.label, model: v.checker.model, mode: v.mode, live: canRunLive(k) }])),
  });
}
