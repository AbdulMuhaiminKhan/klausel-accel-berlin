import { aiRoute } from "@/lib/api";
import { BY_ID } from "@/lib/catalog";
import { checkContract } from "@/lib/check";
import { CONFIGS } from "@/lib/configs";
import { UserError } from "@/lib/errors";
import { savedExample } from "@/lib/example";
import { contractText, contractType, pageImages } from "@/lib/input";
import { hasTokenFactory } from "@/lib/llm";

export const maxDuration = 300;

export const POST = aiRoute("check", async (b) => {
  // The model is never the caller's choice: comparison models run only in the benchmark.
  let cfg = CONFIGS.nemotron;
  let notice: string | undefined;
  if (!hasTokenFactory()) {
    cfg = process.env.OPENAI_API_KEY ? CONFIGS.openai : CONFIGS.claude;
    notice = `Nemotron is not connected yet, so this check ran on ${cfg.checker.model}.`;
  }
  const text = contractText(b.text);
  const images = pageImages(b.images);
  if (!text.trim() && !images.length) throw new UserError("Paste contract text or add a photo.");
  const type = b.type === undefined ? undefined : contractType(b.type);
  const r = await checkContract({ text, images, checker: cfg.checker, mode: cfg.mode, type });
  const flags = r.flags.map((f) => ({
    ...f,
    clauseText: r.clauses.find((c) => c.id === f.clause)?.text ?? "",
    info: f.flag ? BY_ID[f.flag] : null,
  }));
  return { ...r, flags, config: cfg.label, notice };
}, (b) => (typeof b.text === "string" ? savedExample(b.text) : null));
