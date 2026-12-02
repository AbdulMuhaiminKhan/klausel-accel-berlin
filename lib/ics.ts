// Builds an iCalendar file from contract dates, with a reminder two weeks before each.
// The n8n workflow in n8n/deadline-reminder.json runs the same logic in its Code node.
export type DateTerm = { label: string; value: string };

const parse = (v: string) => {
  const m = v.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  return m ? `${m[3]}${m[2].padStart(2, "0")}${m[1].padStart(2, "0")}` : null;
};
const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, " ");

export function datedTerms(dates: DateTerm[]) {
  return dates.filter((d) => parse(d.value));
}

export function buildIcs(contract: string, dates: DateTerm[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const events = datedTerms(dates).map((d, i) => {
    const day = parse(d.value)!;
    return [
      "BEGIN:VEVENT",
      `UID:klausel-${day}-${i}@klausel`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day}`,
      `SUMMARY:${esc(`${d.label}: ${contract}`)}`,
      `DESCRIPTION:${esc(`From your contract check in Klausel (${d.value}).`)}`,
      "BEGIN:VALARM",
      "TRIGGER:-P14D",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(`In two weeks: ${d.label}`)}`,
      "END:VALARM",
      "END:VEVENT",
    ].join("\r\n");
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Klausel//Contract dates//EN", ...events, "END:VCALENDAR"].join("\r\n");
}
