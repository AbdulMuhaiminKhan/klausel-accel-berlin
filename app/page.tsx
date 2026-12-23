import Checker from "./_components/Checker";
import type { Demo } from "./_components/HeroDemo";
import { DATASET } from "@/lib/dataset";
import { savedExample } from "@/lib/example";
import { EXTRA_SAMPLES } from "@/lib/samples";

const SHOWN = [
  ["R01", "Lease"],
  ["A01", "Job offer"],
  ["GYM", "Gym contract"],
] as const;

// The marked-up contracts at the top of the page: flagged clauses plus the one before each, for context.
function demos(): Demo[] {
  return SHOWN.flatMap(([id, tab]) => {
    const s = [...EXTRA_SAMPLES, ...DATASET].find((x) => x.id === id);
    const r = s && savedExample(s.text);
    if (!s || !r) return [];
    const hit = new Set(r.flags.map((f) => f.clause));
    return {
      id,
      text: s.text,
      type: r.type,
      tab,
      title: s.title,
      clauses: r.clauses.filter((c, i) => c.text.startsWith("§") && (hit.has(c.id) || hit.has(r.clauses[i + 1]?.id))),
      flags: r.flags.map(({ clause, quote, info }) => ({ clause, quote, title: info.title, severity: info.severity, why: info.why, law: info.law })),
    };
  });
}

export default function Home() {
  return <Checker demos={demos()} />;
}
