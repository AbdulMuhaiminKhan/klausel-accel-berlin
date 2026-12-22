import { aiRoute } from "@/lib/api";
import { canRunLive } from "@/lib/configs";
import { DATASET } from "@/lib/dataset";
import { UserError } from "@/lib/errors";
import { evalOne } from "@/lib/runEval";

export const maxDuration = 300;

export const POST = aiRoute("eval", async (b) => {
  const c = DATASET.find((x) => x.id === b.id);
  if (!c || typeof b.config !== "string" || !canRunLive(b.config)) throw new UserError("This setup can’t be run live.");
  const score = await evalOne(c, b.config);
  return score.error ? { ...score, error: "This contract could not be checked." } : score;
});
