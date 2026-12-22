import { aiRoute } from "@/lib/api";
import { rewrite } from "@/lib/assistant";
import { context, issue, str } from "@/lib/input";

export const maxDuration = 90;

export const POST = aiRoute("rewrite", async (b) => rewrite({ ...context(b), flags: [] }, str(b.clause, 10), issue(b.issue)));
