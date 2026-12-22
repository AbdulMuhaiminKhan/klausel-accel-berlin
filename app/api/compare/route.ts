import { aiRoute } from "@/lib/api";
import { compare } from "@/lib/assistant";
import { context } from "@/lib/input";

export const maxDuration = 120;

export const POST = aiRoute("compare", async (b) => compare(context(b.a), context(b.b)));
