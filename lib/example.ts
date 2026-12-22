// Results for the built-in sample contracts without any model call, for when live checks are off.
// They come from our own labels for these invented contracts, not from a model run.
import { BY_ID } from "./catalog";
import { maskPii, splitClauses } from "./check";
import { DATASET } from "./dataset";
import { EXTRA_SAMPLES } from "./samples";

type Label = { flag: string; quote: string };

// The two subscription samples are not in the benchmark, so their labels are here.
const EXTRA_LABELS: Record<string, Label[]> = {
  GYM: [
    { flag: "sub_initial_term_over_24", quote: "Die Mindestlaufzeit beträgt 30 Monate ab Vertragsbeginn." },
    { flag: "sub_auto_renew_fixed", quote: "verlängert er sich jeweils um weitere 12 Monate." },
    { flag: "sub_notice_over_1_month", quote: "Die Kündigung muss spätestens drei Monate vor Ablauf der Laufzeit erfolgen" },
    { flag: "sub_strict_form", quote: "ist nur per Einschreiben wirksam." },
    { flag: "sub_no_extraordinary_exit", quote: "Ein Recht zur außerordentlichen Kündigung besteht nicht; die Beiträge bleiben in jedem Fall zu zahlen." },
    { flag: "sub_unilateral_price_change", quote: "Das Studio ist berechtigt, die Beiträge nach eigenem Ermessen jederzeit anzupassen." },
  ],
  MOBIL: [],
};

export function savedExample(text: string) {
  const extra = EXTRA_SAMPLES.find((s) => s.text === text);
  const labelled = DATASET.find((c) => c.text === text);
  const sample = extra ?? labelled;
  if (!sample) return null;
  const labels: Label[] = extra
    ? EXTRA_LABELS[extra.id]
    : labelled!.gold.filter((g) => g.label && g.label !== "trap").map((g) => ({ flag: g.label!, quote: maskPii(g.text) }));
  const clauses = splitClauses(maskPii(text));
  const flags = labels.map(({ flag, quote }) => {
    const clause = clauses.find((c) => c.text.includes(quote));
    if (!clause) throw new Error(`Sample ${sample.id}: label ${flag} matches no clause`);
    return { clause: clause.id, flag, quote, clauseText: clause.text, info: BY_ID[flag] };
  });
  return { type: sample.type, clauses, flags, dropped: [], steps: [], ms: 0, usd: 0, config: "Saved example", saved: true };
}
