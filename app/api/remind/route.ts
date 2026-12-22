import { errorResponse } from "@/lib/api";
import { type Body, readBody } from "@/lib/input";
import { countRequest } from "@/lib/limits";
import { buildIcs, datedTerms } from "@/lib/ics";

// Turns the contract's dates into a calendar file. When an n8n workflow is configured
// (N8N_WEBHOOK_URL), it builds the file; otherwise the same logic runs here.
// Only labels and dates are sent, never the contract text.
export async function POST(req: Request) {
  let body: Body;
  try {
    await countRequest(req.headers, "light");
    body = await readBody(req);
  } catch (e) {
    return errorResponse(e);
  }
  const { contract, dates } = body;
  const clean = datedTerms((Array.isArray(dates) ? dates : []).slice(0, 10).map((d) => ({ label: String(d?.label).slice(0, 80), value: String(d?.value).slice(0, 40) })));
  if (!clean.length) return Response.json({ error: "No calendar dates in this contract." }, { status: 400 });
  const name = String(contract ?? "Contract").slice(0, 80);
  let ics = "";
  let via = "app";
  const hook = process.env.N8N_WEBHOOK_URL;
  if (hook) {
    try {
      const r = await fetch(hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contract: name, dates: clean }), signal: AbortSignal.timeout(8000) });
      const t = await r.text();
      if (r.ok && t.startsWith("BEGIN:VCALENDAR")) {
        ics = t;
        via = "n8n";
      }
    } catch {}
  }
  if (!ics) ics = buildIcs(name, clean);
  return new Response(ics, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="klausel-dates.ics"', "X-Built-By": via },
  });
}
