import { errorResponse } from "@/lib/api";
import { countRequest } from "@/lib/limits";

// Lists the model ids Token Factory offers, so the right ids can be configured.
export async function GET(req: Request) {
  try {
    await countRequest(req.headers, "light");
  } catch (e) {
    return errorResponse(e);
  }
  const key = process.env.TF_API_KEY || process.env.NEBIUS_API_KEY;
  if (!key) return Response.json({ error: "TF_API_KEY is not set" }, { status: 500 });
  const base = (process.env.TF_BASE_URL || "https://api.tokenfactory.nebius.com/v1").replace(/\/$/, "");
  const res = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` } });
  const data = await res.json().catch(() => ({}));
  return Response.json({ status: res.status, ids: (data.data ?? []).map((m: { id: string }) => m.id) });
}
