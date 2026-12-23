"use client";
import { accountsEnabled } from "@/lib/supabase";
import { SAVE_NOTE } from "../_components/Account";
import { useEffect, useState } from "react";
import { type ContractType, post, TYPE_LABEL } from "@/lib/ui";
import { Status } from "../_components/icons";
import { LiveOffNotice, useLiveOff } from "../_components/LiveOff";

type Sample = { id: string; title: string; text: string; type: ContractType };
type Checked = {
  type: ContractType;
  clauses: { id: string; text: string }[];
  flags: { clause: string; flag: string | null; info: { title: string; severity: "high" | "medium" } | null }[];
};
type Verdict = {
  winner: "A" | "B" | "tie";
  summary: string;
  differences: { topic: string; a: string; b: string; better: "A" | "B" | "same" }[];
};

function Side({ label, text, setText, samples }: { label: string; text: string; setText: (s: string) => void; samples: Sample[] }) {
  return (
    <div className="cell">
      <h2>{label}</h2>
      <select onChange={(e) => setText(samples.find((s) => s.id === e.target.value)?.text ?? "")} defaultValue="" aria-label={`${label}: sample`}>
        <option value="" disabled>
          Pick a sample, or paste below…
        </option>
        {samples.map((s) => (
          <option key={s.id} value={s.id}>
            {TYPE_LABEL[s.type]}: {s.title} ({s.id})
          </option>
        ))}
      </select>
      <textarea value={text} onChange={(e) => setText(e.target.value)} aria-label={`${label}: contract text`} lang="de" placeholder="§ 1 Mietsache …" style={{ marginTop: 16 }} />
    </div>
  );
}

export default function Compare() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const off = useLiveOff();
  const [err, setErr] = useState("");
  const [res, setRes] = useState<{ a: Checked; b: Checked; v: Verdict } | null>(null);

  useEffect(() => {
    fetch("/api/dataset")
      .then((r) => r.json())
      .then((d) => setSamples(d.samples ?? []))
      .catch(() => {});
  }, []);

  async function run() {
    setBusy(true);
    setErr("");
    setRes(null);
    try {
      setStage("Checking both contracts…");
      const [ca, cb] = await Promise.all([post<Checked>("/api/check", { text: a }), post<Checked>("/api/check", { text: b })]);
      const ctx = (c: Checked) => ({ type: c.type, clauses: c.clauses, flags: c.flags.map(({ clause, flag }) => ({ clause, flag })) });
      setStage(`Found ${ca.flags.length} and ${cb.flags.length} red flags. Comparing them clause by clause…`);
      const v = await post<Verdict>("/api/compare", { a: ctx(ca), b: ctx(cb) });
      setRes({ a: ca, b: cb, v });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const count = (c: Checked, sev: "high" | "medium") => c.flags.filter((f) => (f.info?.severity ?? "high") === sev).length;
  const verdictText = res ? (res.v.winner === "tie" ? "Neither is clearly safer" : `Offer ${res.v.winner} is the safer one to sign`) : "";

  return (
    <main>
      <div className="pagehead">
        <div className="wrap">
      <h1>Compare two offers</h1>
      <p className="lede">Two flats, two jobs or two gym deals? Klausel checks both and tells you which one asks less of you, clause by clause.</p>
        </div>
      </div>
      <div className="wrap body">
      {off && <LiveOffNotice>Klausel can’t compare contracts at the moment. The <a href="/">example contracts</a> still work.</LiveOffNotice>}
      <div className="form" style={{ marginTop: 0 }}>
        <Side label="Offer A" text={a} setText={setA} samples={samples} />
        <Side label="Offer B" text={b} setText={setB} samples={samples} />
        <div className="cell wide act">
        <div className="row">
          <button className="btn" onClick={run} disabled={busy || off || a.trim().length < 40 || b.trim().length < 40}>
            {busy ? "Working…" : "Compare the offers"}
          </button>
          <span className="fine" aria-live="polite">{busy ? `${stage} This takes about half a minute.` : `Personal data is masked before any AI sees it. Nothing is stored.${accountsEnabled ? " " + SAVE_NOTE : ""}`}</span>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        </div>
      </div>

      {res && (
        <section className="section stack">
          <div className="verdict">
            <div>
              <h2>{verdictText}</h2>
              <p className="muted">
                {res.v.summary}
              </p>
            </div>
          </div>
          <div className="white">
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: "24%" }}>Topic</th>
                    <th>Offer A</th>
                    <th>Offer B</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><b>Red flags</b></td>
                    <td>
                      {count(res.a, "high")} likely invalid, {count(res.a, "medium")} to check
                    </td>
                    <td>
                      {count(res.b, "high")} likely invalid, {count(res.b, "medium")} to check
                    </td>
                  </tr>
                  {res.v.differences.map((d, i) => (
                    <tr key={i}>
                      <td><b>{d.topic}</b></td>
                      <td>
                        {d.a}
                        {d.better === "A" && <Status level="ok">Better</Status>}
                      </td>
                      <td>
                        {d.b}
                        {d.better === "B" && <Status level="ok">Better</Status>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="two">
            {(["a", "b"] as const).map((k) => (
              <div key={k} className="white">
                <h3>Offer {k.toUpperCase()}: red flags</h3>
                {res[k].flags.length === 0 ? (
                  <p className="muted">None from our list.</p>
                ) : (
                  <ul className="plain">
                    {res[k].flags.map((f, i) => (
                      <li key={i}>
                        <Status level={f.info?.severity ?? "high"}>{f.info?.severity === "medium" ? "Check this" : "Likely invalid"}</Status>
                        <span>{f.info?.title ?? "Possible problem"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      </div>
    </main>
  );
}
