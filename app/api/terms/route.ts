import { aiRoute } from "@/lib/api";
import { terms } from "@/lib/assistant";
import { context } from "@/lib/input";

export const maxDuration = 120;

export const POST = aiRoute("terms", async (b) => terms(context(b)));
