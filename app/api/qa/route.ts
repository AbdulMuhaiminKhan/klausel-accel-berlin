import { aiRoute } from "@/lib/api";
import { legalQa } from "@/lib/assistant";
import { history, question } from "@/lib/input";

export const maxDuration = 120;

export const POST = aiRoute("question", async (b) => legalQa(question(b.question), history(b.history)));
