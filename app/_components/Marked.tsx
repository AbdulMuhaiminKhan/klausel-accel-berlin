// Contract text with the offending words run over with a highlighter.

export type Mark = { quote: string; key?: string };

// "§ 5 Bei Auszug ..." splits into its section number and its wording.
export function section(text: string) {
  const m = text.match(/^§\s*\d+[a-z]?/);
  return { no: m?.[0] ?? "", body: m ? text.slice(m[0].length).trim() : text };
}

// The section number a reader can find on paper, or the clause's position when it has none.
export function clauseName(id: string, text = "") {
  return section(text).no || `Clause ${id.replace("c", "")}`;
}

export function Marked({ text, marks }: { text: string; marks: Mark[] }) {
  const { no, body } = section(text);
  const low = body.toLowerCase();
  const spans = marks
    .map(({ quote }) => {
      const q = section(quote).body;
      const at = q ? low.indexOf(q.toLowerCase().slice(0, 40)) : -1;
      return { at, end: Math.min(body.length, at + q.length) };
    })
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at);
  const out: React.ReactNode[] = [];
  let pos = 0;
  spans.forEach((s, i) => {
    const from = Math.max(pos, s.at);
    if (s.end <= from) return;
    out.push(body.slice(pos, from), <mark key={i}>{body.slice(from, s.end)}</mark>);
    pos = s.end;
  });
  out.push(body.slice(pos));
  return (
    <>
      {no && <b className="secno">{no} </b>}
      {out}
    </>
  );
}
