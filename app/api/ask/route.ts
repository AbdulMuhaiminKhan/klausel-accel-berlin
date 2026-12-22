import { aiRoute } from "@/lib/api";
import { ask } from "@/lib/assistant";
import { context, history, question } from "@/lib/input";

export const maxDuration = 120;

export const POST = aiRoute("question", async (b) => ask(context(b), question(b.question), history(b.history)));
