// Synthetic, labelled test contracts. Every clause carries its gold label:
// a red-flag id, "trap" (looks suspicious but is legal), or null (ordinary).
// All names, addresses and account numbers are invented.
import type { ContractType } from "./catalog";

type Variant = { text: string };
type Bank = Record<string, { bad: string[]; trap: string[] }>;

const RENTAL: Bank = {
  deposit_over_3: {
    bad: [
      "Der Mieter leistet eine Mietsicherheit (Kaution) in Höhe von vier Nettokaltmieten, das sind {rent4} EUR.",
      "Als Kaution sind {rent5} EUR zu zahlen. Dies entspricht fünf Monatsmieten ohne Betriebskosten.",
    ],
    trap: [
      "Der Mieter leistet eine Kaution in Höhe von drei Nettokaltmieten ({rent3} EUR). Er ist berechtigt, die Kaution in drei gleichen monatlichen Teilzahlungen zu erbringen.",
    ],
  },
  deposit_lump_sum: {
    bad: [
      "Die Kaution in Höhe von {rent3} EUR ist in einer Summe vor der Schlüsselübergabe zu zahlen. Teilzahlungen sind ausgeschlossen.",
    ],
    trap: ["Die erste Teilzahlung der Kaution ist zusammen mit der ersten Monatsmiete fällig, die weiteren mit den beiden folgenden Monatsmieten."],
  },
  decoration_fixed_schedule: {
    bad: [
      "Der Mieter ist verpflichtet, die Schönheitsreparaturen spätestens alle drei Jahre in Küche und Bad und spätestens alle fünf Jahre in den übrigen Räumen auszuführen.",
      "Die Wohnräume sind vom Mieter unabhängig vom Zustand nach Ablauf von jeweils vier Jahren fachgerecht zu streichen.",
    ],
    trap: [
      "Schönheitsreparaturen sind in der Regel in Küche und Bad alle fünf Jahre und in den übrigen Räumen alle acht Jahre fällig, soweit der Zustand der Wohnung dies erfordert.",
    ],
  },
  decoration_on_move_out: {
    bad: [
      "Bei Auszug hat der Mieter die Wohnung unabhängig vom Zeitpunkt der letzten Schönheitsreparaturen vollständig renoviert und frisch gestrichen zurückzugeben.",
    ],
    trap: ["Bei Beendigung des Mietverhältnisses ist die Wohnung besenrein und mit allen Schlüsseln zurückzugeben."],
  },
  minor_repairs_uncapped: {
    bad: [
      "Der Mieter trägt die Kosten für kleinere Instandhaltungen an Installationsgegenständen, Heiz- und Kocheinrichtungen, Fenster- und Türverschlüssen in voller Höhe.",
      "Reparaturen an Gegenständen, die dem häufigen Zugriff des Mieters ausgesetzt sind, gehen bis zu einem Betrag von 300 EUR im Einzelfall zu Lasten des Mieters.",
    ],
    trap: [
      "Kleinreparaturen an Gegenständen, die dem häufigen Zugriff des Mieters ausgesetzt sind, trägt der Mieter bis 100 EUR im Einzelfall, höchstens jedoch 8 % der Jahresnettokaltmiete pro Jahr.",
    ],
  },
  pets_total_ban: {
    bad: [
      "Jegliche Tierhaltung in der Wohnung ist untersagt. Dies gilt auch für Kleintiere.",
      "Haustiere aller Art, einschließlich Katzen, Hunde, Vögel und Fische, dürfen in der Wohnung nicht gehalten werden.",
    ],
    trap: [
      "Die Haltung von Hunden und Katzen bedarf der Zustimmung des Vermieters, die nach Abwägung im Einzelfall erteilt wird. Kleintiere wie Fische oder Hamster sind erlaubt.",
    ],
  },
  notice_waiver_long: {
    bad: ["Die Parteien verzichten für die Dauer von sechs Jahren ab Vertragsschluss auf ihr Recht zur ordentlichen Kündigung."],
    trap: ["Beide Parteien verzichten wechselseitig für die Dauer von zwei Jahren ab Vertragsschluss auf ihr Recht zur ordentlichen Kündigung."],
  },
  entry_any_time: {
    bad: [
      "Der Vermieter ist berechtigt, die Mieträume jederzeit und ohne vorherige Ankündigung zu betreten.",
      "Der Vermieter behält einen Zweitschlüssel und darf die Wohnung nach eigenem Ermessen zur Kontrolle betreten.",
    ],
    trap: [
      "Der Vermieter darf die Wohnung aus konkretem Anlass, etwa zur Ablesung oder bei Verkauf, nach Ankündigung von mindestens 24 Stunden betreten; bei Gefahr im Verzug auch ohne Ankündigung.",
    ],
  },
  contract_penalty_tenant: {
    bad: [
      "Verstößt der Mieter gegen die Hausordnung, ist er zur Zahlung einer Vertragsstrafe von 250 EUR je Verstoß verpflichtet.",
      "Zieht der Mieter vor Ablauf von zwölf Monaten aus, schuldet er eine pauschale Vertragsstrafe in Höhe einer Monatsmiete.",
    ],
    trap: ["Der Mieter haftet für Schäden, die er oder seine Besucher schuldhaft verursachen, nach den gesetzlichen Vorschriften."],
  },
  tenant_notice_longer: {
    bad: ["Der Mieter kann das Mietverhältnis mit einer Frist von sechs Monaten zum Monatsende kündigen."],
    trap: ["Die Kündigungsfrist für den Mieter beträgt drei Monate. Für den Vermieter gelten die gesetzlichen Fristen nach § 573c BGB."],
  },
};

const RENTAL_NEUTRAL = [
  "Vermietet wird die Wohnung im {floor}. Obergeschoss, bestehend aus {rooms} Zimmern, Küche, Bad und Flur, Wohnfläche ca. {size} m².",
  "Das Mietverhältnis beginnt am 01.{month}.2027 und läuft auf unbestimmte Zeit.",
  "Die monatliche Nettokaltmiete beträgt {rent} EUR. Hinzu kommt eine Vorauszahlung auf die Betriebskosten von {ops} EUR.",
  "Die Miete ist monatlich im Voraus, spätestens am dritten Werktag des Monats, auf das Konto des Vermieters zu zahlen.",
  "Über die Betriebskosten wird jährlich abgerechnet. Umgelegt werden die Kosten nach der Betriebskostenverordnung.",
  "Der Mieter erhält bei Einzug {keys} Wohnungsschlüssel und einen Haustürschlüssel.",
  "Die Hausordnung ist Bestandteil dieses Vertrages. Die Ruhezeiten gelten von 22 bis 6 Uhr.",
  "Untervermietung bedarf der Erlaubnis des Vermieters. Der Mieter hat einen Anspruch nach § 553 BGB bei berechtigtem Interesse.",
  "Änderungen und Ergänzungen dieses Vertrages bedürfen der Textform.",
  "Sollte eine Bestimmung dieses Vertrages unwirksam sein, bleibt die Wirksamkeit der übrigen Bestimmungen unberührt.",
];

const JOB: Bank = {
  overtime_all_included: {
    bad: [
      "Mit der vereinbarten Vergütung sind sämtliche Überstunden abgegolten.",
      "Etwaige Mehrarbeit ist durch das Bruttogehalt in vollem Umfang mit abgegolten, ohne dass es auf deren Umfang ankommt.",
    ],
    trap: [
      "Mit dem Gehalt sind bis zu zehn Überstunden im Monat abgegolten. Darüber hinausgehende Überstunden werden vergütet oder durch Freizeit ausgeglichen.",
    ],
  },
  cutoff_under_3_months: {
    bad: [
      "Ansprüche aus dem Arbeitsverhältnis verfallen, wenn sie nicht innerhalb von vier Wochen nach Fälligkeit schriftlich geltend gemacht werden.",
      "Alle Ansprüche aus dem Arbeitsverhältnis müssen binnen sechs Wochen nach Fälligkeit geltend gemacht werden, andernfalls verfallen sie.",
    ],
    trap: [
      "Ansprüche verfallen, wenn sie nicht innerhalb von drei Monaten nach Fälligkeit in Textform geltend gemacht werden. Dies gilt nicht für Ansprüche auf den gesetzlichen Mindestlohn und für Ansprüche aus vorsätzlicher Pflichtverletzung.",
    ],
  },
  noncompete_unpaid: {
    bad: [
      "Der Arbeitnehmer verpflichtet sich, für die Dauer von zwei Jahren nach Beendigung des Arbeitsverhältnisses nicht für ein Konkurrenzunternehmen tätig zu werden. Eine Entschädigung wird nicht gezahlt.",
      "Für ein Jahr nach Ende des Arbeitsverhältnisses ist dem Arbeitnehmer jede Tätigkeit für Wettbewerber untersagt; als Ausgleich erhält er eine Einmalzahlung von 500 EUR.",
    ],
    trap: [
      "Während der Dauer des Arbeitsverhältnisses ist dem Arbeitnehmer jede Tätigkeit für ein Konkurrenzunternehmen untersagt.",
      "Für ein Jahr nach Beendigung gilt ein Wettbewerbsverbot; der Arbeitgeber zahlt dafür eine Karenzentschädigung in Höhe von 50 % der zuletzt bezogenen vertragsmäßigen Leistungen.",
    ],
  },
  probation_over_6_months: {
    bad: ["Die ersten neun Monate gelten als Probezeit. Während der Probezeit kann das Arbeitsverhältnis mit einer Frist von zwei Wochen gekündigt werden."],
    trap: ["Die ersten sechs Monate gelten als Probezeit, in der beide Seiten mit einer Frist von zwei Wochen kündigen können."],
  },
  leave_below_minimum: {
    bad: [
      "Der Arbeitnehmer hat bei einer Fünf-Tage-Woche Anspruch auf 18 Arbeitstage Erholungsurlaub im Kalenderjahr.",
      "Der jährliche Urlaub beträgt 15 Arbeitstage bei einer Fünf-Tage-Woche.",
    ],
    trap: ["Der Arbeitnehmer erhält bei einer Fünf-Tage-Woche 28 Arbeitstage Erholungsurlaub im Kalenderjahr."],
  },
  notice_longer_for_employee: {
    bad: [
      "Nach der Probezeit kann der Arbeitgeber mit einer Frist von einem Monat, der Arbeitnehmer mit einer Frist von drei Monaten zum Monatsende kündigen.",
    ],
    trap: ["Nach der Probezeit gelten für beide Seiten die gesetzlichen Kündigungsfristen; verlängert sich die Frist für den Arbeitgeber, gilt sie auch für den Arbeitnehmer."],
  },
  training_repay_any_exit: {
    bad: [
      "Endet das Arbeitsverhältnis innerhalb von drei Jahren nach Abschluss der Fortbildung, gleich aus welchem Grund, hat der Arbeitnehmer die vollen Fortbildungskosten zu erstatten.",
    ],
    trap: [
      "Kündigt der Arbeitnehmer ohne einen vom Arbeitgeber zu vertretenden Grund innerhalb von 24 Monaten nach der Fortbildung, erstattet er die Kosten anteilig; für jeden vollen Monat der Beschäftigung mindert sich der Betrag um 1/24.",
    ],
  },
  pay_secrecy: {
    bad: [
      "Der Arbeitnehmer verpflichtet sich, über die Höhe seiner Vergütung gegenüber Dritten und Kollegen Stillschweigen zu bewahren.",
    ],
    trap: ["Der Arbeitnehmer verpflichtet sich, über Betriebs- und Geschäftsgeheimnisse auch nach seinem Ausscheiden Stillschweigen zu bewahren."],
  },
};

const JOB_NEUTRAL = [
  "Der Arbeitnehmer wird ab dem 01.{month}.2027 als {role} eingestellt.",
  "Arbeitsort ist Berlin. Der Arbeitgeber kann bis zu zwei Tage Arbeit im Homeoffice pro Woche gestatten.",
  "Die regelmäßige wöchentliche Arbeitszeit beträgt 40 Stunden bei einer Fünf-Tage-Woche.",
  "Der Arbeitnehmer erhält ein monatliches Bruttogehalt von {salary} EUR, zahlbar jeweils zum Monatsende.",
  "Im Krankheitsfall ist der Arbeitnehmer verpflichtet, die Arbeitsunfähigkeit unverzüglich mitzuteilen.",
  "Nebentätigkeiten sind dem Arbeitgeber vorher anzuzeigen und dürfen berechtigte Interessen des Arbeitgebers nicht beeinträchtigen.",
  "Der Arbeitnehmer erhält einen Zuschuss zum Deutschlandticket in Höhe von 30 EUR monatlich.",
  "Das Arbeitsverhältnis endet ohne Kündigung mit Ablauf des Monats, in dem der Arbeitnehmer die Regelaltersgrenze erreicht.",
  "Änderungen dieses Vertrages bedürfen der Schriftform.",
  "Sollte eine Bestimmung unwirksam sein, bleibt der Vertrag im Übrigen wirksam.",
];

// ---- deterministic generator ------------------------------------------------

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
}

export type GoldClause = { text: string; label: string | null }; // label: flag id | "trap" | null
export type TestContract = { id: string; type: ContractType; title: string; text: string; gold: GoldClause[] };

function fill(t: string, v: Record<string, string | number>) {
  return t.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? k));
}

function make(i: number, type: ContractType): TestContract {
  const r = rng(1000 + (type === "rental" ? i : i + 100) * 7919);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const shuffle = <T,>(a: T[]) => a.map((x) => [r(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const rent = 600 + Math.floor(r() * 12) * 50;
  const vars = {
    rent,
    rent3: rent * 3,
    rent4: rent * 4,
    rent5: rent * 5,
    ops: 150 + Math.floor(r() * 8) * 10,
    floor: 1 + Math.floor(r() * 5),
    rooms: 1 + Math.floor(r() * 4),
    size: 35 + Math.floor(r() * 60),
    keys: 2 + Math.floor(r() * 2),
    month: String(1 + Math.floor(r() * 12)).padStart(2, "0"),
    salary: 3200 + Math.floor(r() * 20) * 150,
    role: pick(["Softwareentwickler", "Projektmanagerin", "Buchhalter", "UX-Designerin", "Vertriebsmitarbeiter"]),
  };
  const bank = type === "rental" ? RENTAL : JOB;
  const ids = shuffle(Object.keys(bank));
  const nBad = 2 + Math.floor(r() * 3); // 2-4 red flags
  const nTrap = 2 + Math.floor(r() * 2); // 2-3 traps
  const badIds = ids.slice(0, nBad);
  const trapIds = ids.slice(nBad, nBad + nTrap);
  const clauses: GoldClause[] = [
    ...(type === "rental" ? RENTAL_NEUTRAL : JOB_NEUTRAL).map((t) => ({ text: fill(t, vars), label: null })),
    ...badIds.map((id) => ({ text: fill(pick(bank[id].bad), vars), label: id })),
    ...trapIds.map((id) => ({ text: fill(pick(bank[id].trap), vars), label: "trap" })),
  ];
  const ordered = [clauses[0], clauses[1], ...shuffle(clauses.slice(2))];
  const title = type === "rental" ? "Mietvertrag über Wohnraum" : "Arbeitsvertrag";
  const parties =
    type === "rental"
      ? `Zwischen Hausverwaltung Spreeblick GmbH (Vermieter), IBAN DE89 3704 0044 0532 0130 00, und Alex Beispiel (Mieter), alex.beispiel@example.com, Tel. 0151 23456789, wird folgender Vertrag geschlossen:`
      : `Zwischen der Nordlicht Software GmbH (Arbeitgeber) und Sam Muster (Arbeitnehmer), Gehaltskonto IBAN DE02 1203 0000 0000 2020 51, sam.muster@example.com, wird folgender Vertrag geschlossen:`;
  const text = `${title}\n\n${parties}\n\n${ordered.map((c, k) => `§ ${k + 1}\n${c.text}`).join("\n\n")}`;
  return { id: `${type === "rental" ? "R" : "A"}${String(i + 1).padStart(2, "0")}`, type, title, text, gold: ordered };
}

export const DATASET: TestContract[] = [
  ...Array.from({ length: 15 }, (_, i) => make(i, "rental")),
  ...Array.from({ length: 15 }, (_, i) => make(i, "employment")),
];
