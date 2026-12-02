"use client";
import { useEffect, useState } from "react";

type Info = { title: string; severity: "high" | "medium"; why: string; law: string; ask: string };
type Flag = { clause: string; flag: string | null; quote: string; note?: string; clauseText: string; info: Info | null };
type Result = {
  type: "rental" | "employment";
  flags: Flag[];
  dropped: unknown[];
  clauses: { id: string; text: string }[];
  steps: { step: string; model: string; ms: number; usd: number }[];
  ms: number;
  usd: number;
  config: string;
  notice?: string;
  error?: string;
};
type Sample = { id: string; title: string; text: string; type: string };

async function toDataUrl(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

function highlight(text: string, quote: string) {
  const i = text.toLowerCase().indexOf(quote.toLowerCase().slice(0, 40));
  if (i < 0) return text;
  const end = Math.min(text.length, i + quote.length);
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, end)}</mark>
      {text.slice(end)}
    </>
  );
}

export default function Home() {
  const [tab, setTab] = useState<"photo" | "text" | "sample">("photo");
  const [text, setText] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/dataset")
      .then((r) => r.json())
      .then((d) => setSamples(d.contracts))
      .catch(() => {});
  }, []);

  async function run() {
    setBusy(true);
    setErr("");
    setRes(null);
    try {
      const body = tab === "photo" ? { images } : { text };
      const r = await fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Something went wrong.");
      setRes(d);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const ready = tab === "photo" ? images.length > 0 : text.trim().length > 40;
  const flagged = new Set(res?.flags.map((f) => f.clause));

  return (
    <main>
      <h1>Know what you&apos;re signing.</h1>
      <p className="lede">
        Photograph or paste a German rental or job contract. Klausel finds clauses that are likely invalid under German
        law, quotes them, and tells you what to ask for instead. In English, in about 20 seconds.
      </p>

      <div className="card">
        <div className="tabs" role="tablist">
          {(["photo", "text", "sample"] as const).map((t) => (
            <button key={t} className={`tab ${tab === t ? "on" : ""}`} onClick={() => setTab(t)} role="tab" aria-selected={tab === t}>
              {t === "photo" ? "Photo of pages" : t === "text" ? "Paste text" : "Try a sample"}
            </button>
          ))}
        </div>

        {tab === "photo" && (
          <label className="drop">
            <div>Take a photo or choose up to 6 pages (JPG, PNG).</div>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              style={{ marginTop: 10 }}
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []).slice(0, 6);
                setImages(await Promise.all(files.map(toDataUrl)));
              }}
            />
            <div className="muted" style={{ marginTop: 10 }}>
              No contract at hand? Use a sample photo:{" "}
              {["R01", "A01"].map((id) => (
                <button
                  key={id}
                  className="tab"
                  style={{ marginLeft: 6 }}
                  onClick={async (e) => {
                    e.preventDefault();
                    const blob = await (await fetch(`/samples/${id}.png`)).blob();
                    setImages([await toDataUrl(new File([blob], `${id}.png`, { type: "image/png" }))]);
                  }}
                >
                  {id === "R01" ? "Lease" : "Job contract"}
                </button>
              ))}
            </div>
            {images.length > 0 && (
              <div className="thumbs">
                {images.map((src, i) => (
                  <img key={i} src={src} alt={`Page ${i + 1}`} />
                ))}
              </div>
            )}
          </label>
        )}

        {tab === "text" && (
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="§ 1 Mietsache …" aria-label="Contract text" />
        )}

        {tab === "sample" && (
          <>
            <select
              onChange={(e) => setText(samples.find((s) => s.id === e.target.value)?.text ?? "")}
              defaultValue=""
              aria-label="Sample contract"
            >
              <option value="" disabled>
                Choose a sample contract…
              </option>
              {samples.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} · {s.title}
                </option>
              ))}
            </select>
            {text && <textarea value={text} onChange={(e) => setText(e.target.value)} style={{ marginTop: 10 }} aria-label="Contract text" />}
          </>
        )}

        <div className="row">
          <button className="btn" disabled={!ready || busy} onClick={run}>
            {busy ? (tab === "photo" ? "Reading and checking…" : "Checking…") : "Check contract"}
          </button>
          <span className="muted">Nothing is stored. IBANs, e-mails and phone numbers are masked before any model sees them.</span>
        </div>
        {err && <div className="err">{err}</div>}
      </div>

      {res && (
        <section>
          <div className="summary">
            <span className="big">
              {res.flags.length === 0 ? "No red flags found" : `${res.flags.length} red flag${res.flags.length > 1 ? "s" : ""}`}
            </span>
            <span className="muted">
              {res.type === "rental" ? "Rental contract" : "Employment contract"} · {res.clauses.length} clauses checked
            </span>
          </div>

          {res.flags.map((f, i) => (
            <div key={i} className={`card flag ${f.info?.severity ?? "high"}`}>
              <span className={`chip ${f.info?.severity ?? "high"}`}>{f.info?.severity === "medium" ? "Check this" : "Likely invalid"}</span>
              <h3>{f.info?.title ?? "Possible problem"}</h3>
              <blockquote>{highlight(f.clauseText, f.quote)}</blockquote>
              {f.info ? (
                <div className="kv">
                  <b>Why</b>
                  <span>{f.info.why}</span>
                  <b>Law</b>
                  <span>{f.info.law}</span>
                  <b>Ask for</b>
                  <span>{f.info.ask}</span>
                </div>
              ) : (
                <p className="muted">{f.note}</p>
              )}
            </div>
          ))}

          <details>
            <summary>Full contract with flagged clauses</summary>
            {res.clauses.map((c) => (
              <div key={c.id} className={`clause ${flagged.has(c.id) ? "hit" : ""}`}>
                {c.text}
              </div>
            ))}
          </details>

          {res.notice && <p className="muted">{res.notice}</p>}
          <div className="steps">
            {res.steps.map((s, i) => (
              <div key={i}>
                {s.step === "read" ? "Read page" : "Checked clauses"} with {s.model} · {(s.ms / 1000).toFixed(1)} s · ${s.usd.toFixed(4)}
              </div>
            ))}
            {res.dropped.length > 0 && <div>{res.dropped.length} unsupported flag(s) removed by the quote check.</div>}
          </div>
        </section>
      )}

      <p className="note">
        Klausel gives orientation, not legal advice. It only flags clause types from a fixed list of 18 known problems, each
        backed by a statute or court ruling, and only when it can quote the clause word for word. Before you act, check
        with a tenants&apos; association (Mieterverein), a trade union or a lawyer.
        <br />
        Built by Abdul Muhaimin Khan for Accel AI Innovate Berlin.
      </p>
    </main>
  );
}
