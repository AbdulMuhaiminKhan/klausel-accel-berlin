import { aiRoute } from "@/lib/api";
import { letter } from "@/lib/assistant";
import { UserError } from "@/lib/errors";
import { context, points, proposals } from "@/lib/input";

export const maxDuration = 120;

export const POST = aiRoute("letter", async (b) => {
  const ctx = { ...context(b), points: points(b.points), proposals: proposals(b.proposals) };
  if (!ctx.flags.length && !ctx.points.length) throw new UserError("Pick at least one point to raise.");
  return letter(ctx, b.stage === "after" ? "after" : "before");
});
