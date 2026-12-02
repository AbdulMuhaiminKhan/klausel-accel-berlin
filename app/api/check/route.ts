import { checkContract } from "@/lib/check";
import { CONFIGS } from "@/lib/configs";
import { BY_ID } from "@/lib/catalog";
import { hasTokenFactory } from "@/lib/llm";

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { text?: string; images?: string[]; config?: string };
    let cfg = CONFIGS[body.config ?? "nemotron"] ?? CONFIGS.nemotron;
    let notice: string | undefined;
    if (cfg.checker.provider === "tokenfactory" && !hasTokenFactory()) {
      cfg = CONFIGS.claude;
      notice = "Nemotron is not connected yet (no Token Factory key), so this check ran on the Claude baseline.";
    }
    if (!body.text?.trim() && !body.images?.length)
      return Response.json({ error: "Paste contract text or add a photo." }, { status: 400 });
    if ((body.images?.length ?? 0) > 6) return Response.json({ error: "At most 6 pages." }, { status: 400 });
    const r = await checkContract({ text: body.text, images: body.images, checker: cfg.checker, mode: cfg.mode });
    const flags = r.flags.map((f) => ({
      ...f,
      clauseText: r.clauses.find((c) => c.id === f.clause)?.text ?? "",
      info: f.flag ? BY_ID[f.flag] : null,
    }));
    return Response.json({ ...r, flags, config: cfg.label, notice });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
