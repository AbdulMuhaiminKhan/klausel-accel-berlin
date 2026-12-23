"use client";
import { useEffect, useState } from "react";
import saved from "@/data/results.json";
import { summarize, type ContractScore } from "@/lib/score";
import { LiveOffNotice, useLiveOff } from "../_components/LiveOff";

type Configs = Record<string, { label: string; model: string; mode: string; live?: boolean }>;
type Saved = { ranAt?: string; runs?: Record<string, ContractScore[]>; configs?: Configs };

const pct = (x: number) => `${Math.round(x * 100)}%`;

function Table({ runs, configs }: { runs: Record<string, ContractScore[]>; configs: Configs }) {
  const rows = Object.entries(runs).map(([k, s]) => ({ k, ...summarize(s) }));
  if (!rows.length) return null;
  const bF1 = Math.max(...rows.map((r) => r.f1)); // ties are all marked
  const anyPhoto = rows.some((r) => r.readAcc !== null);
  const cheapest = rows.reduce((b, r) => (r.usdPerContract < b.usdPerContract ? r : b), rows[0]).k;
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            <th>Setup</th>
            <th className="num">F1</th>
            <th className="num">Precision</th>
            <th className="num">Recall</th>
            <th className="num">Legal traps flagged</th>
            <th className="num">Right rule</th>
            {anyPhoto && <th className="num">Words read right</th>}
            <th className="num">Median time</th>
            <th className="num">Cost / contract</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.k}>
              <td>
                <b>{configs[r.k]?.label ?? r.k}</b>
                <div className="muted">
                  {configs[r.k]?.model}, {r.contracts} contracts{r.errors ? `, ${r.errors} errors` : ""}
                </div>
              </td>
              <td className={`num ${r.f1 === bF1 ? "best" : ""}`}><span>{pct(r.f1)}</span></td>
              <td className="num">{pct(r.precision)}</td>
              <td className="num">{pct(r.recall)}</td>
              <td className="num">{pct(r.trapFalseFlagRate)}</td>
              <td className="num">{configs[r.k]?.mode === "catalog" ? pct(r.rightTypeRate) : "n/a"}</td>
              {anyPhoto && <td className="num">{r.readAcc === null ? "n/a" : `${(r.readAcc * 100).toFixed(1)}%`}</td>}
              <td className="num">{(r.medianMs / 1000).toFixed(1)} s</td>
              <td className={`num ${r.k === cheapest ? "best" : ""}`}><span>${r.usdPerContract.toFixed(4)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Eval() {
  const [configs, setConfigs] = useState<Configs>({});
  const [ids, setIds] = useState<string[]>([]);
  const [pick, setPick] = useState<Record<string, boolean>>({ nemotron: true, "claude-direct": true, claude: true });
  const [runs, setRuns] = useState<Record<string, ContractScore[]>>({});
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const off = useLiveOff();
  const s = saved as Saved;
  const live = Object.entries(configs).filter(([, v]) => v.live);

  useEffect(() => {
    fetch("/api/dataset")
      .then((r) => r.json())
      .then((d) => {
        setConfigs(d.configs);
        setIds(d.contracts.map((c: { id: string }) => c.id));
      })
      .catch(() => setProgress("Couldn’t load the benchmark contracts. Reload the page to try again."));
  }, []);

  async function run() {
    setBusy(true);
    const out: Record<string, ContractScore[]> = {};
    let stopped = "";
    for (const cfg of live.map(([k]) => k).filter((k) => pick[k])) {
      if (stopped) break;
      out[cfg] = [];
      let i = 0;
      const worker = async () => {
        while (i < ids.length && !stopped) {
          const id = ids[i++];
          const r = await fetch("/api/eval", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, config: cfg }) }).catch(() => null);
          const d = await r?.json().catch(() => null);
          // A refused request is not a score, so stop there and keep what already ran.
          if (!r?.ok || !d) {
            stopped = d?.error ?? "The benchmark stopped because the server didn’t answer. Please try again.";
            return;
          }
          out[cfg].push(d);
          setProgress(`${configs[cfg]?.label}: ${out[cfg].length}/${ids.length}`);
          setRuns({ ...out });
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
    }
    setBusy(false);
    setProgress(stopped || "Done");
  }

  function download() {
    const blob = new Blob([JSON.stringify({ ranAt: new Date().toISOString(), runs, configs }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "klausel-eval.json";
    a.click();
  }

  return (
    <main>
      <div className="pagehead">
        <div className="wrap">
      <h1>How we measured</h1>
      <p className="lede">
        30 labelled German contracts (15 rental, 15 employment) with 2 to 4 invalid clauses each, plus legal
        &quot;trap&quot; clauses that look suspicious but are fine, such as a deposit of exactly three months. A good checker
        finds the invalid clauses and leaves the traps alone.
      </p>
        </div>
      </div>
      <div className="wrap body stack">

      {s.runs && (
        <div className="white">
          <h2>Results{s.ranAt ? `, run ${new Date(s.ranAt).toLocaleString("en-GB")}` : ""}</h2>
          <Table runs={s.runs} configs={s.configs ?? configs} />
        </div>
      )}

      <div className="white">
        <h2>On real clauses</h2>
        <p className="realnote">
          The contracts above are invented, which makes them an easier test. We also tried 25 clauses quoted word for word in
          rulings of Germany’s highest civil and labour courts, 17 of them invalid and 8 valid. Klausel on Nemotron caught 13 of
          the 17 and wrongly flagged 2 of the 8. Claude Opus 5.5, asked directly, caught 14 of the 17 and wrongly flagged 5 of
          the 8.
        </p>
      </div>

      {off && <LiveOffNotice>The benchmark can’t be run here at the moment. The results of our own run are above.</LiveOffNotice>}
      {!off && <div className="white">
        <h2>Run the benchmark live</h2>
        <div className="runpick">
        {live.map(([k, v]) => (
          <label key={k} className="tick">
            <input type="checkbox" checked={!!pick[k]} onChange={(e) => setPick({ ...pick, [k]: e.target.checked })} />
            <span>
              {v.label} <span className="muted">({v.model})</span>
            </span>
          </label>
        ))}
        </div>
        <div className="row">
          <button className="btn" onClick={run} disabled={busy || !ids.length || !live.some(([k]) => pick[k])}>
            {busy ? "Running…" : `Run on ${ids.length} contracts`}
          </button>
          {Object.keys(runs).length > 0 && !busy && (
            <button className="ghost" onClick={download}>
              Download results
            </button>
          )}
          <span className="muted">{progress}</span>
        </div>
        <div style={{ marginTop: 16 }}>
          <Table runs={runs} configs={configs} />
        </div>
      </div>}

      <div className="notes">
        <p>F1 balances precision (flags that were real problems) and recall (real problems that were found). &quot;Legal traps
        flagged&quot; counts compliant clauses wrongly flagged; lower is better. &quot;Asked directly&quot; means the model gets the
        contract and a plain instruction, the way people use a chatbot today.</p>
        <p>Prices are list prices per million tokens, read on 2 Dec 2026: Nemotron 3.5 Super VL $0.30 in / $0.90 out, DeepSeek V4.1 Flash $0.30 / $1.20, Claude Opus 5.5 $4 / $20. Each setup ran once on all 30 contracts (2 Dec 2026), so small differences in time and cost are within normal run-to-run variation.</p>
        <p>&quot;From photos&quot; setups get each contract as a phone-style photo of the printed page (tilted, unevenly lit, JPEG) and must read it first; &quot;words read right&quot; is the share of the contract’s words found in the transcript.</p>
      </div>
      </div>
    </main>
  );
}
