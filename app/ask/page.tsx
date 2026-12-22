"use client";
import { useEffect, useRef, useState } from "react";
import { post } from "@/lib/ui";
import { LiveOffNotice, useLiveOff } from "../_components/LiveOff";

type Rule = { id: string; title: string; law: string };
type Msg = { role: "user" | "assistant"; text: string; rules?: Rule[]; inScope?: boolean };

const STARTERS = [
  "My landlord wants five months’ rent as a deposit. Is that allowed?",
  "Do I have to repaint the flat when I move out?",
  "My job contract says all overtime is included in my salary. Is that legal?",
  "How do I cancel my gym membership, and how much notice do I need?",
];

export default function Ask() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const off = useLiveOff();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [msgs, busy]);

  async function ask(question: string) {
    if (!question.trim() || busy || off) return;
    const history = msgs.map(({ role, text }) => ({ role, text }));
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setQ("");
    setBusy(true);
    try {
      const d = await post<{ answer: string; rules: Rule[]; inScope: boolean }>("/api/qa", { question, history });
      setMsgs((m) => [...m, { role: "assistant", text: d.answer, rules: d.rules, inScope: d.inScope }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", text: `That didn't work: ${(e as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="narrow">
      <h1 className="page">Ask about German contracts</h1>
      <p className="lede">
        Questions about renting, your job contract or a subscription in Germany. Answers lean on the same 45 sourced rules
        the checker uses, and say when something depends on your case.
      </p>
      {off && <LiveOffNotice>Klausel can’t answer questions at the moment. The <a href="/">example contracts</a> still work.</LiveOffNotice>}
      <div className="card">
        <div className="chat tall" ref={box} aria-live="polite">
          {msgs.length === 0 && (
            <div className="suggest" style={{ margin: 0 }}>
              {STARTERS.map((s) => (
                <button key={s} onClick={() => ask(s)} disabled={off}>
                  {s}
                </button>
              ))}
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`msg ${m.role === "user" ? "user" : "bot"}`}>
              {m.inScope === false && <span className="chip medium" style={{ marginBottom: 6 }}>Outside what Klausel covers</span>}
              <div>{m.text}</div>
              {m.rules && m.rules.length > 0 && (
                <div className="sources">
                  {m.rules.map((r) => (
                    <span key={r.id}>
                      {r.title} · {r.law}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
          {busy && <div className="msg bot muted">Looking it up…</div>}
        </div>
        <form
          className="askrow"
          onSubmit={(e) => {
            e.preventDefault();
            ask(q);
          }}
        >
          <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask in English, German or your own language…" aria-label="Your question" />
          <button className="btn" disabled={busy || off || !q.trim()}>
            Ask
          </button>
        </form>
      </div>
      <p className="note">
        Orientation, not legal advice. For anything with money or deadlines at stake, check with a Mieterverein, your trade
        union, the Verbraucherzentrale or a lawyer. Have a contract? <a href="/">Check it clause by clause</a>.
      </p>
    </main>
  );
}
