import { aiRoute } from "@/lib/api";
import { clauses, contractType } from "@/lib/input";
import { reviewContract } from "@/lib/review";

export const maxDuration = 300;

export const POST = aiRoute("review", async (b) => reviewContract(contractType(b.type), clauses(b.clauses)));
