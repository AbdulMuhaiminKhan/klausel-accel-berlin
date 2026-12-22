"use client";
import { accountsEnabled } from "@/lib/supabase";
import { SAVE_NOTE } from "./_components/Account";
import { lawLink } from "@/lib/sources";
import { useEffect, useRef, useState } from "react";
import { readPdf } from "@/lib/pdf";
import { contractName, post, saveToLibrary } from "@/lib/ui";
import { LiveOffNotice, useLiveOff } from "./_components/LiveOff";
import { SaveCheck } from "./_components/Account";

type ContractType = "rental" | "employment" | "subscription";
type Info = { title: string; severity: "high" | "medium"; why: string; law: string; ask: string };
type Flag = { clause: string; flag: string | null; quote: string; note?: string; clauseText: string; info: Info | null };
type Clause = { id: string; text: string };
type Result = {
  type: ContractType;
  flags: Flag[];
  dropped: unknown[];
  clauses: Clause[];
  steps: { step: string; model: string; ms: number; usd: number }[];
  ms: number;
  usd: number;
  config: string;
  notice?: string;
  saved?: boolean; // a built-in example answered without AI
};
type Sample = { id: string; title: string; text: string; type: ContractType };
type Msg = { role: "user" | "assistant"; text: string; cites?: string[] };
type Term = { label: string; value: string; clause: string };
type Terms = { items: Term[]; money: Term[]; dates: Term[] };
type Point = { title: string; clause: string; quote: string; why: string; ask: string; law?: string; level: "high" | "medium" | "info" };
type Review = { verdict: "clarify" | "caution" | "standard"; points: Point[]; dropped: number; parts: number; unread: number; ms: number; usd: number };
const LEVEL: Record<Point["level"], string> = { high: "Raise before signing", medium: "Worth asking", info: "Good to know" };

const TYPE_LABEL: Record<ContractType, string> = {
  rental: "Rental contract",
  employment: "Job contract",
  subscription: "Subscription",
};
const SUGGEST: Record<ContractType, string[]> = {
  rental: ["Do I have to repaint when I move out?", "How much deposit is allowed?", "Can I get out of this lease early?"],
  employment: ["Is my overtime paid?", "How much holiday do I get?", "What happens if I quit after 4 months?"],
  subscription: ["How do I cancel and by when?", "Can they raise the price?", "What if I get injured?"],
};
const STAGES = ["Reading pages", "Masking personal data", "Splitting clauses", "Checking 45 known problems", "Verifying quotes"];

async function toDataUrl(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

function highlight(text = "", quote = "") {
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

type Rewrite = { clause: string; original: string; german: string; english: string; change: string; ms: number; usd: number };
type RwState = { busy?: boolean; err?: string; data?: Rewrite; lang?: "german" | "english" };

// Word-level diff (longest common subsequence), so a redraft reads like tracked changes.
function wordDiff(a: string, b: string): { op: "same" | "del" | "add"; text: string }[] {
  const x = a.split(/(\s+)/).filter(Boolean);
  const y = b.split(/(\s+)/).filter(Boolean);
  if (x.length * y.length > 400_000) return [{ op: "del", text: a }, { op: "add", text: " " + b }];
  const dp = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--)
    for (let j = y.length - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: { op: "same" | "del" | "add"; text: string }[] = [];
  const push = (op: "same" | "del" | "add", text: string) => {
    const last = out[out.length - 1];
    if (last && last.op === op) last.text += text;
    else out.push({ op, text });
  };
  let i = 0, j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) { push("same", x[i]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) push("del", x[i++]);
    else push("add", y[j++]);
  }
  while (i < x.length) push("del", x[i++]);
  while (j < y.length) push("add", y[j++]);
  return out;
}

function Redline({ state, onRetry, onLang }: { state: RwState; onRetry: () => void; onLang: (l: "german" | "english") => void }) {
  if (state.busy)
    return (
      <div className="redline loading" aria-live="polite">
        <span className="bar" aria-hidden="true" />
        Nemotron is redrafting this clause in fair German wording…
      </div>
    );
  if (state.err)
    return (
      <div className="redline err-box" role="alert">
        Couldn’t redraft this clause: {state.err}{" "}
        <button className="ghost small" onClick={onRetry}>Try again</button>
      </div>
    );
  const d = state.data;
  if (!d) return null;
  const lang = state.lang ?? "german";
  return (
    <div className="redline" aria-live="polite">
      <div className="redhead">
        <b>Fair version, as tracked changes</b>
        <div className="seg mini" role="group" aria-label="Language">
          <button aria-pressed={lang === "german"} onClick={() => onLang("german")}>Changes (German)</button>
          <button aria-pressed={lang === "english"} onClick={() => onLang("english")}>English</button>
        </div>
      </div>
      {lang === "german" ? (
        <p className="diff" lang="de">
          {wordDiff(d.original, d.german).map((p, k) =>
            p.op === "same" ? <span key={k}>{p.text}</span> : p.op === "del" ? <del key={k}>{p.text}</del> : <ins key={k}>{p.text}</ins>,
          )}
        </p>
      ) : (
        <p className="diff">{d.english}</p>
      )}
      {d.change && <p className="change">{d.change}</p>}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="ghost small" onClick={() => navigator.clipboard.writeText(d.german)}>Copy German wording</button>
        <span className="muted">Added to your letter automatically · {(d.ms / 1000).toFixed(1)} s · ${d.usd.toFixed(4)}</span>
      </div>
    </div>
  );
}

// Names the model that did the checking, in words a judge or user recognises.
function engineName(steps: { step: string; model: string }[]) {
  const m = steps.find((s) => s.step === "check")?.model ?? "";
  if (/nemotron/i.test(m)) return `${steps.some((s) => s.step === "read") ? "Read and checked" : "Checked"} by Nemotron 3.5 Super VL on Nebius Token Factory`;
  return `Checked by ${m.split("/").pop()}`;
}

export default function Home() {
  const [tab, setTab] = useState<"photo" | "text" | "sample">("sample");
  const [kind, setKind] = useState<"auto" | ContractType>("auto");
  const [text, setText] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [sampleId, setSampleId] = useState("");
  const [calBusy, setCalBusy] = useState(false);
  const [fileNote, setFileNote] = useState("");
  const [calErr, setCalErr] = useState("");
  const off = useLiveOff();
  const formRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [res, setRes] = useState<Result | null>(null);
  const [terms, setTerms] = useState<Terms | null>(null);
  const [err, setErr] = useState("");
  const [panel, setPanel] = useState<"ask" | "letter" | "doc">("ask");
  const [focus, setFocus] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState(false);
  const [letter, setLetter] = useState<{ subject: string; german: string; english: string } | null>(null);
  const [letterLang, setLetterLang] = useState<"german" | "english">("german");
  const [signed, setSigned] = useState<"before" | "after">("before");
  const [writing, setWriting] = useState(false);
  const [letterErr, setLetterErr] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [reviewErr, setReviewErr] = useState("");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [showInfo, setShowInfo] = useState(false);
  const [rw, setRw] = useState<Record<string, RwState>>({});
  const resultsRef = useRef<HTMLDivElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const open = localStorage.getItem("klausel.open");
      if (open) {
        localStorage.removeItem("klausel.open");
        const o = JSON.parse(open);
        setTab("text");
        setText(o.text);
        setKind(o.type);
      }
    } catch {}
    fetch("/api/dataset")
      .then((r) => r.json())
      .then((d) => setSamples(d.samples ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!busy) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 2500);
    return () => clearInterval(t);
  }, [busy]);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight });
  }, [msgs, asking]);

  function pickSample(id: string) {
    const s = samples.find((x) => x.id === id);
    setSampleId(id);
    setText(s?.text ?? "");
    if (s) setKind(s.type);
  }

  function tryType(type: ContractType) {
    const s = samples.find((x) => x.type === type);
    setTab("sample");
    if (s) pickSample(s.id);
    else setKind(type);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function addToCalendar() {
    if (!res || !terms) return;
    setCalBusy(true);
    setCalErr("");
    try {
      const r = await fetch("/api/remind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contract: TYPE_LABEL[res.type], dates: terms.dates }),
      });
      if (!r.ok) throw new Error((await r.json()).error ?? "Couldn’t make the calendar file.");
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "klausel-dates.ics";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setCalErr((e as Error).message);
    } finally {
      setCalBusy(false);
    }
  }

  const ctx = (r: Result) => ({ type: r.type, clauses: r.clauses, flags: r.flags.map(({ clause, flag }) => ({ clause, flag })) });

  async function run() {
    setBusy(true);
    setErr("");
    setRes(null);
    setTerms(null);
    setMsgs([]);
    setLetter(null);
    setFocus(null);
    setReview(null);
    setReviewErr("");
    setPicked(new Set());
    setRw({});
    try {
      const body = { ...(tab === "photo" ? { images } : { text }), ...(kind === "auto" ? {} : { type: kind }) };
      const d = await post<Result>("/api/check", body);
      setRes(d);
      setPanel(d.saved ? "doc" : "ask");
      if (tab !== "photo")
        saveToLibrary({
          name: contractName(text),
          type: d.type,
          text,
          flags: d.flags.map((f) => ({ flag: f.flag, title: f.info?.title ?? "Possible problem", severity: f.info?.severity ?? "high" })),
        });
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
      if (d.saved) return;
      post<Terms>("/api/terms", ctx(d))
        .then(setTerms)
        .catch(() => setTerms({ items: [], money: [], dates: [] }));
      startReview(d);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function ask(question: string) {
    if (!res || !question.trim()) return;
    const history = msgs.map(({ role, text }) => ({ role, text }));
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setQ("");
    setAsking(true);
    try {
      const d = await post<{ answer: string; cites: string[] }>("/api/ask", { ...ctx(res), question, history });
      setMsgs((m) => [...m, { role: "assistant", text: d.answer, cites: d.cites }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", text: `Sorry, that didn't work: ${(e as Error).message}` }]);
    } finally {
      setAsking(false);
    }
  }

  function startReview(d: Result) {
    setReview(null);
    setReviewErr("");
    post<Review>("/api/review", { type: d.type, clauses: d.clauses })
      .then((r) => {
        setReview(r);
        setPicked(new Set(r.points.map((p, i) => (p.level === "high" ? i : -1)).filter((i) => i >= 0).slice(0, 12)));
      })
      .catch((e) => setReviewErr((e as Error).message));
  }

  async function redraft(key: string, clause: string, issue: { title: string; why?: string; law?: string; ask?: string; quote?: string }) {
    if (!res) return;
    setRw((m) => ({ ...m, [key]: { busy: true } }));
    try {
      const data = await post<Rewrite>("/api/rewrite", { type: res.type, clauses: res.clauses, clause, issue });
      setRw((m) => ({ ...m, [key]: { data } }));
    } catch (e) {
      setRw((m) => ({ ...m, [key]: { err: (e as Error).message } }));
    }
  }

  function togglePick(i: number) {
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  }

  async function writeLetter() {
    if (!res) return;
    setWriting(true);
    setLetter(null);
    setLetterErr("");
    try {
      const points = (review?.points ?? []).filter((_, i) => picked.has(i)).map(({ clause, title, quote, ask, law }) => ({ clause, title, quote, ask, law }));
      const byClause = new Map<string, string>();
      Object.values(rw).forEach((r) => r.data && byClause.set(r.data.clause, r.data.german));
      const proposals = [...byClause].map(([clause, german]) => ({ clause, german }));
      setLetter(await post("/api/letter", { ...ctx(res), points, proposals, stage: signed }));
    } catch (e) {
      setLetterErr((e as Error).message);
    } finally {
      setWriting(false);
    }
  }

  function showClause(id: string) {
    setFocus(id);
    setPanel("doc");
    setTimeout(() => document.getElementById(`clause-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 30);
  }

  const isSample = samples.some((s) => s.text === text);
  const ready = off ? tab === "sample" && isSample : tab === "photo" ? images.length > 0 : text.trim().length > 40;
  const flagged = new Set(res?.flags.map((f) => f.clause));
  const high = res?.flags.filter((f) => f.info?.severity !== "medium").length ?? 0;
  const med = (res?.flags.length ?? 0) - high;
  const termRows = terms ? [...terms.dates, ...terms.money, ...terms.items] : [];
  const rHigh = review?.points.filter((p) => p.level === "high").length ?? 0;
  const rMed = review?.points.filter((p) => p.level === "medium").length ?? 0;
  const headline =
    res && res.flags.length > 0
      ? `${res.flags.length} clause${res.flags.length > 1 ? "s" : ""} to push back on`
      : !review
        ? "No clause matched our 45 known problems"
        : rHigh > 0
          ? `${rHigh} point${rHigh > 1 ? "s" : ""} to clarify before signing`
          : rMed > 0 || review.unread > 0
            ? "Proceed with care"
            : "Looks standard";

  return (
    <main>
      <section className="hero">
        <div>
          <h1>
            Know what you’re signing. <em>Before</em> you sign.
          </h1>
          <p className="lede">
            Klausel reads German contracts and finds clauses that are likely invalid under German law. It explains them in plain
            English, redrafts each one in fair German wording you can propose, and writes the letter asking for changes.
          </p>
          <p className="label">Try it on an example</p>
          <div className="pills">
            <button className="pill" onClick={() => tryType("rental")} disabled={!samples.length}>
              A lease <span lang="de">· Mietvertrag</span>
            </button>
            <button className="pill" onClick={() => tryType("employment")} disabled={!samples.length}>
              A job offer <span lang="de">· Arbeitsvertrag</span>
            </button>
            <button className="pill" onClick={() => tryType("subscription")} disabled={!samples.length}>
              A gym contract
            </button>
          </div>
        </div>
        <figure className="sheet" aria-label="Example of a flagged clause">
          <p className="para">§ 4 Mietsicherheit</p>
          <p>
            Der Mieter leistet eine Kaution in Höhe von <mark>vier Nettokaltmieten</mark>, das sind 3.400 EUR, zahlbar vor
            Schlüsselübergabe.
          </p>
          <p className="dim">§ 5 Betriebskosten …</p>
          <div className="margin-note">
            <b>Likely invalid.</b> A deposit may be at most three months of net cold rent, payable in three instalments. §
            551 BGB. Ask them to cut it to 2.550 EUR.
          </div>
        </figure>
      </section>

      <p className="sect"><b>§ 1</b> Add your contract</p>
      <div className="card" ref={formRef} id="check">
        {off && (
          <LiveOffNotice>
            Klausel can’t check your own contract at the moment. The built-in examples still work: they show the answers we
            wrote for these invented contracts, and no AI runs.
          </LiveOffNotice>
        )}
        <p className="label">What kind of contract?</p>
        <div className="seg" role="group" aria-label="Contract type">
          {(["auto", "rental", "employment", "subscription"] as const).map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k === "auto" ? "Detect for me" : TYPE_LABEL[k]}
            </button>
          ))}
        </div>

        <p className="label">How do you want to add it?</p>
        <div className="seg" role="group" aria-label="Input">
          {(off ? (["sample"] as const) : (["sample", "photo", "text"] as const)).map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t === "photo" ? "Photo or PDF" : t === "text" ? "Paste text" : "Try a sample"}
            </button>
          ))}
        </div>

        {tab === "photo" && (
          <label className="drop">
            <strong>Take a photo, or choose pages or a PDF</strong>
            JPG, PNG or PDF, up to 6 pages. Straight from your phone camera works.
            <div>
              <input
                type="file"
                accept="image/*,application/pdf"
                multiple
                aria-label="Contract photos or PDF"
                style={{ marginTop: 12 }}
                onChange={async (e) => {
                  const files = Array.from(e.target.files ?? []);
                  setFileNote("");
                  setErr("");
                  const pdf = files.find((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
                  if (pdf) {
                    setFileNote("Opening the PDF…");
                    try {
                      const r = await readPdf(pdf);
                      if (r.text) {
                        setTab("text");
                        setText(r.text);
                        setFileNote(`Took the text from your PDF (${r.pages} page${r.pages > 1 ? "s" : ""}). Check it below, then press Check contract.`);
                      } else {
                        setImages(r.images);
                        setFileNote(`Your PDF looks scanned, so Nemotron will read its ${r.images.length} page image${r.images.length > 1 ? "s" : ""}.${r.pages > 6 ? " Only the first 6 pages are used." : ""}`);
                      }
                    } catch {
                      setFileNote("");
                      setErr("Couldn’t open that PDF. If it’s password-protected, save it without a password or take photos instead.");
                    }
                    return;
                  }
                  setImages(await Promise.all(files.slice(0, 6).map(toDataUrl)));
                }}
              />
            </div>
            <div className="row" style={{ justifyContent: "center" }}>
              <span className="muted">No contract at hand?</span>
              {["R01", "A01"].map((id) => (
                <button
                  key={id}
                  className="ghost"
                  onClick={async (e) => {
                    e.preventDefault();
                    const blob = await (await fetch(`/samples/${id}.png`)).blob();
                    setImages([await toDataUrl(new File([blob], `${id}.png`, { type: "image/png" }))]);
                  }}
                >
                  {id === "R01" ? "Sample lease photo" : "Sample job contract photo"}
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

        {fileNote && <p className="muted" aria-live="polite">{fileNote}</p>}

        {tab === "text" && (
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="§ 1 Mietsache …" aria-label="Contract text" />
        )}

        {tab === "sample" && (
          <div className="inputs">
            <div>
              <select
                onChange={(e) => pickSample(e.target.value)}
                value={sampleId}
                aria-label="Sample contract"
              >
                <option value="" disabled>
                  Choose a sample contract…
                </option>
                {samples.map((s) => (
                  <option key={s.id} value={s.id}>
                    {TYPE_LABEL[s.type]} · {s.title} ({s.id})
                  </option>
                ))}
              </select>
              <p className="muted">All samples are invented, including names and account numbers.</p>
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} aria-label="Contract text" placeholder="The sample appears here. You can edit it." />
          </div>
        )}

        <div className="row">
          <button className="btn" disabled={!ready || busy} onClick={run}>
            {busy ? "Checking…" : off ? "Show example result" : "Check contract"}
          </button>
          <span className="muted">Your contract is not stored. {tab === "photo" ? "Nemotron reads the pages first, then IBANs, e-mails and phone numbers are masked for every later step." : "IBANs, e-mails and phone numbers are masked before any AI sees them."}{accountsEnabled ? " " + SAVE_NOTE : ""}</span>
        </div>
        {busy && !off && (
          <div className="progress" aria-live="polite">
            {STAGES.slice(tab === "photo" ? 0 : 1).map((s, i) => (
              <span key={s} className={i <= stage ? "on" : ""}>
                {s}
              </span>
            ))}
          </div>
        )}
        {err && <div className="err">{err}</div>}
      </div>

      {res && (
        <section className="results" ref={resultsRef}>
          <p className="sect"><b>§ 2</b> What we found</p>
          <div className="verdict">
            <div>
              <h2>
                {headline}
              </h2>
              <span className="muted">
                {TYPE_LABEL[res.type]} · {res.saved ? `${res.clauses.length} clauses` : `${res.clauses.length} clauses checked in ${(res.ms / 1000).toFixed(1)} s`}
              </span>
              <span className="engine">
                {res.saved ? "Example result from our own labels, no AI used" : `${engineName(res.steps)} · $${res.usd.toFixed(4)} for this check`}
              </span>
            </div>
            <div className="meter">
              {high > 0 && <span className="chip">{high} likely invalid</span>}
              {med > 0 && <span className="chip medium">{med} to check</span>}
              {review && rHigh > 0 && <span className="chip">{rHigh} to raise</span>}
              {review && rMed > 0 && <span className="chip medium">{rMed} to ask about</span>}
              {res.flags.length === 0 && review?.verdict === "standard" && <span className="chip ok">Looks standard</span>}
            </div>
          </div>
          {res.notice && <p className="muted">{res.notice}</p>}
          {!res.saved && <SaveCheck type={res.type} title={`${TYPE_LABEL[res.type]}, ${res.flags.length} flag(s)`} flags={res.flags} fair={Object.values(rw).flatMap((r) => (r.data ? [r.data] : []))} />}

          {!res.saved && (<>
          <div className="card terms">
            <h3 className="sub">Key terms at a glance</h3>
            {!terms && <p className="muted" style={{ margin: 0 }}>Pulling out dates, money and deadlines…</p>}
            {terms && termRows.length === 0 && <p className="muted" style={{ margin: 0 }}>No key terms found.</p>}
            {termRows.length > 0 && (
              <div className="termgrid">
                {termRows.map((t, i) => (
                  <button key={i} className="term" onClick={() => showClause(t.clause)} title="Show the clause">
                    <span>{t.label}</span>
                    <b>{t.value}</b>
                  </button>
                ))}
              </div>
            )}
            {terms && terms.dates.some((d) => /\d{1,2}\.\d{1,2}\.\d{4}/.test(d.value)) && (
              <div className="row" style={{ marginTop: 14 }}>
                <button className="ghost" onClick={addToCalendar} disabled={calBusy}>
                  {calBusy ? "Making the calendar file…" : "Add these dates to my calendar"}
                </button>
                <span className="muted">With a reminder two weeks before each one. Only the dates are sent, not the contract.</span>
              </div>
            )}
            {calErr && <div className="err">{calErr}</div>}
          </div>

          <p className="sect" style={{ marginTop: 28 }}><b>§ 3</b> Everything worth raising</p>
          <div className="card review" style={{ marginTop: 0 }}>
            <div className="reviewhead">
              <div>
                <h3 className="sub" style={{ margin: 0 }}>Wider review</h3>
                <p className="muted" style={{ margin: "4px 0 0" }}>
                  Nemotron read all {res.clauses.length} clauses like a tenant advisor would, beyond the 45 known problems. Every
                  point quotes your contract.
                </p>
              </div>
              {review && (
                <span className="engine">
                  {review.parts > 1 ? `${review.parts} parts in parallel · ` : ""}
                  {(review.ms / 1000).toFixed(0)} s · ${review.usd.toFixed(4)}
                </span>
              )}
            </div>
            {!review && !reviewErr && (
              <p className="muted" aria-live="polite">
                Reading the whole contract for anything worth asking about. Long contracts take up to a minute…
              </p>
            )}
            {reviewErr && (
              <div className="err">
                {reviewErr}{" "}
                <button className="ghost" onClick={() => startReview(res)}>
                  Try again
                </button>
              </div>
            )}
            {review && review.unread > 0 && (
              <div className="err" role="alert">
                {review.unread} of {review.parts} parts of your contract could not be reviewed, so points may be missing.{" "}
                <button className="ghost" onClick={() => startReview(res)}>
                  Try again
                </button>
              </div>
            )}
            {review && review.unread === 0 && review.points.length === 0 && <p className="muted">Nothing beyond standard terms stood out.</p>}
            {review && review.points.length > 0 && (
              <>
                <ol className="points">
                  {review.points.map((p, i) => (p.level === "info" && !showInfo ? null :
                    <li key={i} className={`point ${p.level} ${focus === p.clause ? "sel" : ""}`}>
                      <label className="pick" title="Include in the letter">
                        <input type="checkbox" checked={picked.has(i)} onChange={() => togglePick(i)} />
                        <span className="visually-hidden">Include in the letter</span>
                      </label>
                      <div>
                        <span className={`chip ${p.level === "high" ? "" : p.level}`}>{LEVEL[p.level]}</span>
                        <h4>{p.title}</h4>
                        <button className="quote" onClick={() => showClause(p.clause)} title="Show the clause">
                          “{p.quote}”
                        </button>
                        <p>{p.why}{p.law ? <span className="muted"> ({p.law})</span> : null}</p>
                        {p.ask && (
                          <p className="ask">
                            <b>Ask:</b> {p.ask}
                          </p>
                        )}
                        {p.level !== "info" && !rw[`p${i}`]?.data && !rw[`p${i}`]?.busy && !rw[`p${i}`]?.err && (
                          <button className="ghost small rwbtn" onClick={() => redraft(`p${i}`, p.clause, p)}>
                            Suggest fair wording
                          </button>
                        )}
                        {rw[`p${i}`] && (
                          <Redline
                            state={rw[`p${i}`]}
                            onRetry={() => redraft(`p${i}`, p.clause, p)}
                            onLang={(l) => setRw((m) => ({ ...m, [`p${i}`]: { ...m[`p${i}`], lang: l } }))}
                          />
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
                {review.points.some((p) => p.level === "info") && (
                  <button className="ghost small" style={{ marginTop: 10 }} onClick={() => setShowInfo((v) => !v)}>
                    {showInfo ? "Hide" : "Show"} {review.points.filter((p) => p.level === "info").length} good-to-know points
                  </button>
                )}
                <div className="row packrow">
                  <span className="muted">
                    {picked.size} point{picked.size === 1 ? "" : "s"} ticked{picked.size > 15 ? " (the letter covers the first 15)" : ""}. Klausel turns them into one German letter to send.
                  </span>
                  <button
                    className="btn"
                    disabled={picked.size === 0 && res.flags.length === 0}
                    onClick={() => {
                      setPanel("letter");
                      writeLetter();
                      setTimeout(() => document.querySelector(".panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                    }}
                  >
                    Write my negotiation letter
                  </button>
                </div>
              </>
            )}
          </div>

          </>)}

          <p className="sect" style={{ marginTop: 28 }}><b>{res.saved ? "§ 3" : "§ 4"}</b> {res.saved ? "Clauses courts struck down" : "Clauses courts struck down, fair wording, questions and your letter"}</p>
          <div className="grid2">
            <div className="flags">
              {res.flags.length === 0 && (
                <div className="card allgood">
                  <h3 style={{ marginTop: 0 }}>Nothing from our list of 45 known problems.</h3>
                  <p className="muted">These are clauses courts have already struck down.{res.saved ? "" : " The wider review above covers everything else worth asking about."}</p>
                </div>
              )}
              {res.flags.map((f, i) => (
                <div key={i} className={`card flag ${f.info?.severity ?? "high"} ${focus === f.clause ? "sel" : ""}`}>
                  <span className={`chip ${f.info?.severity ?? "high"}`}>
                    {f.info?.severity === "medium" ? "Check this" : "Likely invalid"}
                  </span>
                  <h3>{f.info?.title ?? "Possible problem"}</h3>
                  <blockquote>{highlight(f.clauseText, f.quote)}</blockquote>
                  {f.info ? (
                    <div className="kv">
                      <b>Why</b>
                      <span>{f.info.why}</span>
                      <b>Law</b>
                      <span>
                        {f.info.law}
                        {lawLink(f.flag) && (
                          <>
                            {" "}
                            <a className="lawlink" href={lawLink(f.flag)!.url} target="_blank" rel="noopener noreferrer" title={lawLink(f.flag)!.title}>
                              Read the law
                            </a>
                          </>
                        )}
                      </span>
                      <b>Ask for</b>
                      <span>{f.info.ask}</span>
                    </div>
                  ) : (
                    <p className="muted">{f.note}</p>
                  )}
                  <div className="row flagactions">
                    {!res.saved && !rw[`f${i}`]?.data && !rw[`f${i}`]?.busy && (
                      <button
                        className="btn small"
                        onClick={() => redraft(`f${i}`, f.clause, { title: f.info?.title ?? "Possible problem", why: f.info?.why, law: f.info?.law, ask: f.info?.ask, quote: f.quote })}
                      >
                        Suggest fair wording
                      </button>
                    )}
                    <button className="ghost small" onClick={() => showClause(f.clause)}>
                      Show in contract
                    </button>
                  </div>
                  {rw[`f${i}`] && (
                    <Redline
                      state={rw[`f${i}`]}
                      onRetry={() => redraft(`f${i}`, f.clause, { title: f.info?.title ?? "Possible problem", why: f.info?.why, law: f.info?.law, ask: f.info?.ask, quote: f.quote })}
                      onLang={(l) => setRw((m) => ({ ...m, [`f${i}`]: { ...m[`f${i}`], lang: l } }))}
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="card panel">
              <div className="tabs" role="tablist">
                {(
                  [
                    ["ask", "Ask Klausel"],
                    ["letter", "Draft a letter"],
                    ["doc", "Full contract"],
                  ] as const
                ).filter(([k]) => !res.saved || k === "doc").map(([k, l]) => (
                  <button key={k} role="tab" aria-selected={panel === k} onClick={() => setPanel(k)}>
                    {l}
                  </button>
                ))}
              </div>

              {panel === "ask" && (
                <div>
                  <div className="chat" ref={chatRef} aria-live="polite">
                    {msgs.length === 0 && (
                      <p className="muted" style={{ margin: 0 }}>
                        Ask anything about this contract, in English, German or your own language. Answers cite the clauses
                        they rely on.
                      </p>
                    )}
                    {msgs.map((m, i) => (
                      <div key={i} className={`msg ${m.role === "user" ? "user" : "bot"}`}>
                        {m.role === "assistant" ? m.text.replace(/\s*\[c\d+\]/g, "") : m.text}
                        {m.cites && m.cites.length > 0 && (
                          <div>
                            {m.cites.map((c) => (
                              <button key={c} className="cite" onClick={() => showClause(c)}>
                                {c.replace("c", "Clause ")}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    {asking && <div className="msg bot muted">Thinking…</div>}
                  </div>
                  <div className="suggest">
                    {SUGGEST[res.type].map((s) => (
                      <button key={s} onClick={() => ask(s)} disabled={asking}>
                        {s}
                      </button>
                    ))}
                  </div>
                  <form
                    className="askrow"
                    onSubmit={(e) => {
                      e.preventDefault();
                      ask(q);
                    }}
                  >
                    <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about this contract…" aria-label="Your question" />
                    <button className="btn" disabled={asking || !q.trim()}>
                      Ask
                    </button>
                  </form>
                </div>
              )}

              {panel === "letter" && (
                <div>
                  {res.flags.length === 0 && picked.size === 0 ? (
                    <p className="muted">Tick the points you want to raise in the wider review, and Klausel writes the letter.</p>
                  ) : (
                    <>
                      <div className="seg" role="group" aria-label="Signed already?">
                        <button aria-pressed={signed === "before"} onClick={() => setSigned("before")}>
                          Not signed yet
                        </button>
                        <button aria-pressed={signed === "after"} onClick={() => setSigned("after")}>
                          Already signed
                        </button>
                      </div>
                      {Object.values(rw).some((r) => r.data) && (
                        <p className="muted" style={{ marginTop: 0 }}>
                          The letter proposes the fair wording you generated for {new Set(Object.values(rw).filter((r) => r.data).map((r) => r.data!.clause)).size} clause(s), word for word.
                        </p>
                      )}
                      <button className="btn" onClick={writeLetter} disabled={writing}>
                        {writing ? "Writing…" : letter ? "Write again" : "Write the letter"}
                      </button>
                      {letterErr && <div className="err">{letterErr}</div>}
                      {letter && (
                        <div style={{ marginTop: 16 }}>
                          <div className="row" style={{ marginTop: 0, justifyContent: "space-between" }}>
                            <div className="seg" style={{ margin: 0 }}>
                              <button aria-pressed={letterLang === "german"} onClick={() => setLetterLang("german")}>
                                German (send this)
                              </button>
                              <button aria-pressed={letterLang === "english"} onClick={() => setLetterLang("english")}>
                                English
                              </button>
                            </div>
                            <button className="ghost" onClick={() => navigator.clipboard.writeText(`${letter.subject}\n\n${letter[letterLang]}`)}>
                              Copy
                            </button>
                          </div>
                          <p style={{ fontWeight: 650, margin: "12px 0 6px" }}>{letter.subject}</p>
                          <div className="letter">{letter[letterLang]}</div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {panel === "doc" && (
                <div className="doc">
                  {res.clauses.map((c) => (
                    <div key={c.id} id={`clause-${c.id}`} className={`clause ${flagged.has(c.id) ? "hit" : ""} ${focus === c.id ? "focus" : ""}`}>
                      <span className="cid">{c.id.replace("c", "#")}</span>
                      {c.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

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
        Klausel gives orientation, not legal advice. It only flags clause types from a fixed list of 45 known problems, each
        backed by a statute or court ruling, and only when it can quote the clause word for word. Before you act, check with
        a tenants’ association (Mieterverein), a trade union, a consumer advice centre (Verbraucherzentrale) or a lawyer.
        <br />
        Built by Abdul Muhaimin Khan for Accel AI Innovate Berlin.
      </p>
    </main>
  );
}
