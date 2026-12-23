"use client";
import { accountsEnabled } from "@/lib/supabase";
import { lawLink } from "@/lib/sources";
import { useEffect, useRef, useState } from "react";
import { readPdf } from "@/lib/pdf";
import { contractName, post, saveToLibrary } from "@/lib/ui";
import { SAVE_NOTE, SaveCheck } from "./Account";
import HeroDemo, { type Demo } from "./HeroDemo";
import { Status } from "./icons";
import { LiveOffNotice, useLiveOff } from "./LiveOff";
import { clauseName, Marked } from "./Marked";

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

type Rewrite = { clause: string; original: string; german: string; english: string; change: string; ms: number; usd: number };
type RwState = { busy?: boolean; err?: string; data?: Rewrite };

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

function Redline({ state, onRetry }: { state: RwState; onRetry: () => void }) {
  if (state.busy)
    return (
      <p className="redline wait" aria-live="polite">
        Nemotron is redrafting this clause in fair German wording…
      </p>
    );
  if (state.err)
    return (
      <div className="redline failed" role="alert">
        Couldn’t redraft this clause: {state.err}{" "}
        <button className="linkish" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  const d = state.data;
  if (!d) return null;
  return (
    <div className="redline" aria-live="polite">
      <h5>Fair wording to propose</h5>
      <p className="diff" lang="de">
        {wordDiff(d.original, d.german).map((p, k) =>
          p.op === "same" ? <span key={k}>{p.text}</span> : p.op === "del" ? <del key={k}>{p.text}</del> : <ins key={k}>{p.text}</ins>,
        )}
      </p>
      {d.english && <p className="english">{d.english}</p>}
      {d.change && <p className="change">{d.change}</p>}
      <div className="row">
        <CopyButton text={d.german}>Copy the German wording</CopyButton>
        <span className="muted">Goes into your letter automatically.</span>
      </div>
    </div>
  );
}

function CopyButton({ text, children }: { text: string; children: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="linkish"
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        })
      }
    >
      <span aria-live="polite">{done ? "Copied" : children}</span>
    </button>
  );
}

function Tick({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className="tick">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      {children}
    </label>
  );
}

// Names the model that did the checking, in words a judge or user recognises.
function engineName(steps: { step: string; model: string }[]) {
  const m = steps.find((s) => s.step === "check")?.model ?? "";
  if (/nemotron/i.test(m)) return `${steps.some((s) => s.step === "read") ? "Read and checked" : "Checked"} by Nemotron 3.5 Super VL on Nebius Token Factory`;
  return `Checked by ${m.split("/").pop()}`;
}

export default function Checker({ demos }: { demos: Demo[] }) {
  const [tab, setTab] = useState<"photo" | "text" | "sample">("photo");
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
  const [panel, setPanel] = useState<"ask" | "letter" | "doc">("doc");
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
  const [showRepeats, setShowRepeats] = useState(false);
  const [rw, setRw] = useState<Record<string, RwState>>({});
  const resultsRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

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
    if (off) setTab("sample");
  }, [off]);

  useEffect(() => {
    if (!busy) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 2500);
    return () => clearInterval(t);
  }, [busy]);

  useEffect(() => {
    if (msgs.length) sheetRef.current?.scrollTo({ top: sheetRef.current.scrollHeight });
  }, [msgs, asking]);

  function pickSample(id: string) {
    const s = samples.find((x) => x.id === id);
    setSampleId(id);
    setText(s?.text ?? "");
    if (s) setKind(s.type);
  }

  function tryDemo(d: Demo) {
    setTab("sample");
    setSampleId(d.id);
    setText(d.text);
    setKind(d.type);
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
      setPanel("doc");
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
        const listed = new Set(d.flags.map((f) => f.clause)); // the letter covers these anyway
        setReview(r);
        setPicked(new Set(r.points.map((p, i) => (p.level === "high" && !listed.has(p.clause) ? i : -1)).filter((i) => i >= 0).slice(0, 12)));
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

  // Beside the findings the contract scrolls inside its own sheet; stacked on a phone, the page moves to it.
  function showClause(id: string) {
    setFocus(id);
    setPanel("doc");
    setTimeout(() => {
      const el = document.getElementById(`clause-${id}`);
      const sheet = sheetRef.current;
      if (!el || !sheet) return;
      sheet.scrollTo({ top: el.offsetTop - sheet.clientHeight / 3, behavior: "smooth" });
      if (matchMedia("(max-width: 1000px)").matches) sheet.parentElement?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 30);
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

  const textOf = (id: string) => res?.clauses.find((c) => c.id === id)?.text ?? "";
  const issueOf = (f: Flag) => ({ title: f.info?.title ?? "Possible problem", why: f.info?.why, law: f.info?.law, ask: f.info?.ask, quote: f.quote });
  const drafted = new Set(Object.values(rw).flatMap((r) => (r.data ? [r.data.clause] : []))).size;
  // The wider review often finds the struck-down clauses again; those are folded away so nothing is listed twice.
  const repeats = review?.points.filter((p) => flagged.has(p.clause)).length ?? 0;
  const infoCount = review?.points.filter((p) => p.level === "info" && !flagged.has(p.clause)).length ?? 0;

  function letterFromPoints() {
    setPanel("letter");
    writeLetter();
    setTimeout(() => sheetRef.current?.parentElement?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function addFiles(files: File[]) {
    setFileNote("");
    setErr("");
    const pdf = files.find((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
    if (!pdf) return setImages(await Promise.all(files.slice(0, 6).map(toDataUrl)));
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
  }

  return (
    <main>
      <section className="hero">
        <div className="wrap">
          <div>
            <h1>
              <span>Know what you’re signing.</span> <span>Before you sign.</span>
            </h1>
            <p className="lede">
              Klausel reads German contracts and marks the clauses that are likely invalid under German law. It explains each one
              in plain English, drafts fair wording and writes the letter asking for changes.
            </p>
            <div className="row">
              <a className="btn" href="#check">
                {off ? "Try an example" : "Check my contract"}
              </a>
              <p className="free">Free, no account needed. Your contract is not stored.</p>
            </div>
          </div>
          <HeroDemo demos={demos} onTry={tryDemo} />
        </div>
      </section>

      <section className="section wrap" ref={formRef} id="check">
        <h2>Add your contract</h2>
        <div className="form intake">
          {off && (
            <LiveOffNotice>
              Klausel can’t check your own contract at the moment. The built-in examples still work: they show the answers we
              wrote for these invented contracts, and no AI runs.
            </LiveOffNotice>
          )}
          <fieldset className="cell">
            <legend className="visually-hidden">What kind of contract?</legend>
            <span className="celllabel" aria-hidden="true">What kind of contract?</span>
            <div className="ticks">
              {(["auto", "rental", "employment", "subscription"] as const).map((k) => (
                <Tick key={k} name="kind" checked={kind === k} onChange={() => setKind(k)}>
                  {k === "auto" ? "Detect for me" : TYPE_LABEL[k]}
                </Tick>
              ))}
            </div>
          </fieldset>
          <fieldset className="cell">
            <legend className="visually-hidden">How do you want to add it?</legend>
            <span className="celllabel" aria-hidden="true">How do you want to add it?</span>
            <div className="ticks">
              {(off ? (["sample"] as const) : (["photo", "text", "sample"] as const)).map((t) => (
                <Tick key={t} name="source" checked={tab === t} onChange={() => setTab(t)}>
                  {t === "photo" ? "Photo or PDF" : t === "text" ? "Paste the text" : "Try a sample"}
                </Tick>
              ))}
            </div>
          </fieldset>

          {tab === "photo" && (
            <div className="cell wide">
              <label className="drop">
                <strong>Take a photo, or choose pages or a PDF</strong>
                JPG, PNG or PDF, up to 6 pages. Straight from your phone camera works.
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  multiple
                  aria-label="Contract photos or PDF"
                  style={{ display: "block" }}
                  onChange={(e) => addFiles(Array.from(e.target.files ?? []))}
                />
              </label>
              <div className="row" style={{ marginTop: 8 }}>
                <span>No contract at hand?</span>
                {["R01", "A01"].map((id) => (
                  <button
                    key={id}
                    className="linkish"
                    onClick={async () => {
                      const blob = await (await fetch(`/samples/${id}.png`)).blob();
                      setImages([await toDataUrl(new File([blob], `${id}.png`, { type: "image/png" }))]);
                    }}
                  >
                    {id === "R01" ? "Use a sample lease photo" : "Use a sample job contract photo"}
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
              {fileNote && <p className="muted" aria-live="polite">{fileNote}</p>}
            </div>
          )}

          {tab === "sample" && (
            <div className="cell wide">
              <label>
                <span className="celllabel">Sample contract</span>
                <select onChange={(e) => pickSample(e.target.value)} value={sampleId}>
                  <option value="" disabled>
                    Choose a sample contract…
                  </option>
                  {samples.map((s) => (
                    <option key={s.id} value={s.id}>
                      {TYPE_LABEL[s.type]}: {s.title} ({s.id})
                    </option>
                  ))}
                </select>
              </label>
              <p className="muted">All samples are invented, including names and account numbers.</p>
            </div>
          )}

          {(tab === "text" || (tab === "sample" && text)) && (
            <div className="cell wide">
              <label>
                <span className="celllabel">Contract text</span>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  lang="de"
                  placeholder="§ 1 Mietsache …"
                />
              </label>
              {fileNote && <p className="muted" aria-live="polite">{fileNote}</p>}
            </div>
          )}

          <div className="cell wide act">
            <div className="row">
              <button className="btn" disabled={!ready || busy} onClick={run}>
                {busy ? "Checking…" : off ? "Show example result" : "Check contract"}
              </button>
              <p className="fine">
                Your contract is not stored.{" "}
                {tab === "photo"
                  ? "Nemotron reads the pages first, then IBANs, e-mails and phone numbers are masked for every later step."
                  : "IBANs, e-mails and phone numbers are masked before any AI sees them."}
                {accountsEnabled ? " " + SAVE_NOTE : ""}
              </p>
            </div>
            {busy && !off && (
              <ol className="stages" aria-live="polite">
                {STAGES.slice(tab === "photo" ? 0 : 1).map((s, i) => (
                  <li key={s} className={i <= stage ? "on" : ""}>
                    {s}
                  </li>
                ))}
              </ol>
            )}
            {err && <p className="err" role="alert">{err}</p>}
          </div>
        </div>
      </section>

      {res && (
        <section className="section wrap results" ref={resultsRef}>
          <div className="verdict">
            <div>
              <h2>{headline}</h2>
              <p className="muted">
                {res.saved
                  ? `${TYPE_LABEL[res.type]}, ${res.clauses.length} clauses. This example result comes from our own labels, no AI was used.`
                  : `${TYPE_LABEL[res.type]}, ${res.clauses.length} clauses checked in ${(res.ms / 1000).toFixed(1)} s for $${res.usd.toFixed(4)}. ${engineName(res.steps)}.`}
              </p>
            </div>
            <div className="tally">
              {high > 0 && <Status level="high">{high} likely invalid</Status>}
              {med > 0 && <Status level="medium">{med} to check</Status>}
              {review && res.flags.length === 0 && rHigh > 0 && <Status level="high">{rHigh} to raise</Status>}
              {review && res.flags.length === 0 && rMed > 0 && <Status level="medium">{rMed} to ask about</Status>}
              {res.flags.length === 0 && review?.verdict === "standard" && <Status level="ok">Looks standard</Status>}
            </div>
          </div>
          {res.notice && <p className="muted" style={{ marginTop: 12 }}>{res.notice}</p>}
          {!res.saved && <SaveCheck type={res.type} title={`${TYPE_LABEL[res.type]}, ${res.flags.length} flag(s)`} flags={res.flags} fair={Object.values(rw).flatMap((r) => (r.data ? [r.data] : []))} />}

          {!res.saved && (
            <>
              <div className="termgrid" aria-label="Key terms">
                {!terms && <p className="term wait">Pulling out dates, money and deadlines…</p>}
                {terms && termRows.length === 0 && <p className="term wait">No key terms found.</p>}
                {termRows.map((t, i) => (
                  <button key={i} className="term" onClick={() => showClause(t.clause)} title="Show the clause">
                    <span>{t.label}</span>
                    <b>{t.value}</b>
                  </button>
                ))}
              </div>
              {terms && terms.dates.some((d) => /\d{1,2}\.\d{1,2}\.\d{4}/.test(d.value)) && (
                <div className="row after-terms">
                  <button className="ghost" onClick={addToCalendar} disabled={calBusy}>
                    {calBusy ? "Making the calendar file…" : "Add these dates to my calendar"}
                  </button>
                  <span className="muted">With a reminder two weeks before each one. Only the dates are sent, not the contract.</span>
                </div>
              )}
              {calErr && <p className="err">{calErr}</p>}
            </>
          )}

          <div className="desk">
            <div>
              <h3 className="group">Clauses courts have struck down</h3>
              <div className="findings">
                {res.flags.length === 0 && (
                  <div className="empty">
                    <b>Nothing from our list of 45 known problems.</b>
                    <p className="muted">These are clauses courts have already struck down.{res.saved ? "" : " The wider review below covers everything else worth asking about."}</p>
                  </div>
                )}
                {res.flags.map((f, i) => {
                  const key = `f${i}`;
                  const link = lawLink(f.flag);
                  return (
                    <article key={key} className={`finding ${focus === f.clause ? "sel" : ""}`}>
                      <Status level={f.info?.severity ?? "high"}>{f.info?.severity === "medium" ? "Check this" : "Likely invalid"}</Status>
                      <h4>{f.info?.title ?? "Possible problem"}</h4>
                      <blockquote className="clausetext" lang="de">
                        <Marked text={f.clauseText} marks={[f]} />
                      </blockquote>
                      {f.info ? (
                        <dl className="facts">
                          <dt>Why</dt>
                          <dd>{f.info.why}</dd>
                          <dt>Law</dt>
                          <dd>
                            {f.info.law}{" "}
                            {link && (
                              <a className="lawlink" href={link.url} target="_blank" rel="noopener noreferrer" title={link.title}>
                                Read the law
                              </a>
                            )}
                          </dd>
                          <dt>Ask for</dt>
                          <dd>{f.info.ask}</dd>
                        </dl>
                      ) : (
                        <p className="muted">{f.note}</p>
                      )}
                      <div className="row">
                        {!res.saved && !rw[key]?.data && !rw[key]?.busy && (
                          <button className="btn" onClick={() => redraft(key, f.clause, issueOf(f))}>
                            Suggest fair wording
                          </button>
                        )}
                        <button className="ghost" onClick={() => showClause(f.clause)}>
                          Show in contract
                        </button>
                      </div>
                      {rw[key] && <Redline state={rw[key]} onRetry={() => redraft(key, f.clause, issueOf(f))} />}
                    </article>
                  );
                })}
              </div>

              {!res.saved && (
                <>
                  <h3 className="group group-gap">Everything else worth raising</h3>
                  <p className="muted">
                    Nemotron read all {res.clauses.length} clauses the way a tenant advisor would. Every point quotes your contract.
                    {review && review.points.length > repeats ? " Tick the ones you want in your letter." : ""}
                  </p>
                  <div className="findings">
                    {!review && !reviewErr && (
                      <p className="wait muted" aria-live="polite">
                        Reading the whole contract for anything worth asking about. Long contracts take up to a minute…
                      </p>
                    )}
                    {(reviewErr || (review && review.unread > 0)) && (
                      <div className="wait err" role="alert">
                        {reviewErr || `${review!.unread} of ${review!.parts} parts of your contract could not be reviewed, so points may be missing.`}{" "}
                        <button className="linkish" onClick={() => startReview(res)}>
                          Try again
                        </button>
                      </div>
                    )}
                    {review && review.unread === 0 && review.points.length === 0 && <p className="empty muted">Nothing beyond standard terms stood out.</p>}
                    {review && review.unread === 0 && repeats > 0 && repeats === review.points.length && !showRepeats && (
                      <p className="empty">Nothing new. The wider review raised the same clauses as the list above.</p>
                    )}
                    {review?.points.map((p, i) => {
                      if (flagged.has(p.clause) ? !showRepeats : p.level === "info" && !showInfo) return null;
                      const key = `p${i}`;
                      return (
                        <article key={key} className={`finding point ${focus === p.clause ? "sel" : ""}`}>
                          <label className="pick tick" style={{ alignItems: "flex-start" }}>
                            <input type="checkbox" checked={picked.has(i)} onChange={() => togglePick(i)} />
                            <span className="visually-hidden">Include “{p.title}” in the letter</span>
                          </label>
                          <div>
                            <Status level={p.level}>{LEVEL[p.level]}</Status>
                            <h4>{p.title}</h4>
                            <button className="quote" lang="de" onClick={() => showClause(p.clause)} title="Show the clause">
                              „{p.quote}“
                            </button>
                            <dl className="facts">
                              <dt>Why</dt>
                              <dd>{p.why}</dd>
                              {p.law && (
                                <>
                                  <dt>Law</dt>
                                  <dd>{p.law}</dd>
                                </>
                              )}
                              {p.ask && (
                                <>
                                  <dt>Ask for</dt>
                                  <dd>{p.ask}</dd>
                                </>
                              )}
                            </dl>
                            {p.level !== "info" && !rw[key] && !flagged.has(p.clause) && (
                              <div className="row">
                                <button className="ghost" onClick={() => redraft(key, p.clause, p)}>
                                  Suggest fair wording
                                </button>
                              </div>
                            )}
                            {rw[key] && <Redline state={rw[key]} onRetry={() => redraft(key, p.clause, p)} />}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  {repeats > 0 && (
                    <button className="linkish more" onClick={() => setShowRepeats((v) => !v)}>
                      {showRepeats ? "Hide" : "Show"} {repeats} point{repeats === 1 ? "" : "s"} on clauses already listed above
                    </button>
                  )}
                  {infoCount > 0 && (
                    <button className="linkish more" onClick={() => setShowInfo((v) => !v)}>
                      {showInfo ? "Hide" : "Show"} {infoCount} good-to-know point{infoCount === 1 ? "" : "s"}
                    </button>
                  )}
                  {review && (
                    <div className="lettercall">
                      <button className="btn" disabled={writing || (picked.size === 0 && res.flags.length === 0)} onClick={letterFromPoints}>
                        Write my negotiation letter
                      </button>
                      <p className="muted">
                        One German letter covering the struck-down clauses{picked.size > 0 ? ` and your ${picked.size} ticked point${picked.size === 1 ? "" : "s"}` : ""}
                        {picked.size > 15 ? " (the first 15)" : ""}.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="panel">
              <div className="foldertabs" role="tablist">
                {(
                  [
                    ["doc", "Contract"],
                    ["ask", "Ask"],
                    ["letter", "Letter"],
                  ] as const
                )
                  .filter(([k]) => !res.saved || k === "doc")
                  .map(([k, l]) => (
                    <button key={k} role="tab" id={`tab-${k}`} aria-controls="desk-sheet" aria-selected={panel === k} onClick={() => setPanel(k)}>
                      {l}
                    </button>
                  ))}
              </div>
              <div className="sheet" id="desk-sheet" role="tabpanel" aria-labelledby={`tab-${panel}`} ref={sheetRef} tabIndex={0}>
                {panel === "ask" && (
                  <>
                    <div className="chat" aria-live="polite">
                      {msgs.length === 0 && (
                        <p>
                          Ask anything about this contract, in English, German or your own language. Answers cite the clauses they
                          rely on.
                        </p>
                      )}
                      {msgs.map((m, i) => (
                        <div key={i} className={`msg ${m.role === "user" ? "user" : "bot"}`}>
                          {m.role === "assistant" ? m.text.replace(/\s*\[c\d+\]/g, "") : m.text}
                          {m.cites && m.cites.length > 0 && (
                            <div className="cites">
                              {m.cites.map((c) => (
                                <button key={c} className="linkish" onClick={() => showClause(c)}>
                                  {clauseName(c, textOf(c))}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      {asking && <p className="muted">Reading your contract…</p>}
                    </div>
                    {msgs.length === 0 && (
                      <div className="suggest">
                        {SUGGEST[res.type].map((s) => (
                          <button key={s} onClick={() => ask(s)} disabled={asking}>
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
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
                  </>
                )}

                {panel === "letter" &&
                  (res.flags.length === 0 && picked.size === 0 ? (
                    <p>Tick the points you want to raise, and Klausel writes the letter.</p>
                  ) : (
                    <>
                      <fieldset className="cell" style={{ padding: 0 }}>
                        <legend className="visually-hidden">Have you signed already?</legend>
                        <div className="ticks">
                          <Tick name="signed" checked={signed === "before"} onChange={() => setSigned("before")}>
                            Not signed yet
                          </Tick>
                          <Tick name="signed" checked={signed === "after"} onChange={() => setSigned("after")}>
                            Already signed
                          </Tick>
                        </div>
                      </fieldset>
                      {drafted > 0 && (
                        <p className="muted">
                          The letter proposes your fair wording for {drafted} clause{drafted === 1 ? "" : "s"}, word for word.
                        </p>
                      )}
                      <button className="btn" onClick={writeLetter} disabled={writing}>
                        {writing ? "Writing…" : letter ? "Write it again" : "Write the letter"}
                      </button>
                      {letterErr && <p className="err" role="alert">{letterErr}</p>}
                      {letter && (
                        <>
                          <div className="letterhead">
                            <div className="ticks">
                              <Tick name="letterlang" checked={letterLang === "german"} onChange={() => setLetterLang("german")}>
                                German, to send
                              </Tick>
                              <Tick name="letterlang" checked={letterLang === "english"} onChange={() => setLetterLang("english")}>
                                English
                              </Tick>
                            </div>
                            <CopyButton text={`${letter.subject}\n\n${letter[letterLang]}`}>Copy the letter</CopyButton>
                          </div>
                          <p className="subject">{letter.subject}</p>
                          <div className="letter" lang={letterLang === "german" ? "de" : "en"}>
                            {letter[letterLang]}
                          </div>
                        </>
                      )}
                    </>
                  ))}

                {panel === "doc" && (
                  <div className="doc" lang="de">
                    {res.clauses.map((c) => (
                      <p key={c.id} id={`clause-${c.id}`} className={`clause ${focus === c.id ? "focus" : ""}`}>
                        <Marked text={c.text} marks={res.flags.filter((f) => f.clause === c.id)} />
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="steps">
            {res.steps.map((s, i) => (
              <div key={i}>
                {s.step === "read" ? "Read page" : "Checked clauses"} with {s.model} in {(s.ms / 1000).toFixed(1)} s, ${s.usd.toFixed(4)}
              </div>
            ))}
            {review && (
              <div>
                Reviewed the whole contract{review.parts > 1 ? ` in ${review.parts} parallel parts` : ""} in {(review.ms / 1000).toFixed(0)} s, ${review.usd.toFixed(4)}
              </div>
            )}
            {res.dropped.length > 0 && <div>{res.dropped.length} unsupported flag(s) removed by the quote check.</div>}
          </div>
        </section>
      )}

      {!res && (
        <section className="section wrap basis">
          <h2>What a flag is based on</h2>
          <div className="basistext">
            <p>
              Klausel looks for 45 clause types that German law or German courts have already ruled on. A clause is only flagged
              when Klausel can quote it word for word from your contract, and every flag names its statute or ruling.
            </p>
            <p>
              It still makes mistakes. On 25 real clauses taken from court rulings it caught 13 of the 17 invalid ones and wrongly
              flagged 2 of the 8 valid ones. <a href="/eval">See the full benchmark</a>.
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
