"use client";
import { useEffect, useState } from "react";
import { accountsEnabled, supabase, useUser, type SavedCheck } from "@/lib/supabase";
import { SAVE_NOTE, SignInForm } from "../_components/Account";

const TYPE: Record<string, string> = { rental: "Rental contract", employment: "Job contract", subscription: "Subscription" };

export default function MyChecks() {
  const { user, ready } = useUser();
  const [items, setItems] = useState<SavedCheck[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    const sb = supabase();
    if (!sb || !user) return setItems(null);
    sb.from("saved_checks")
      .select("id, created_at, contract_type, title, summary")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) setErr(error.message);
        setItems((data as SavedCheck[]) ?? []);
      });
  }, [user]);

  async function remove(id: string) {
    const sb = supabase();
    if (!sb) return;
    const { error } = await sb.from("saved_checks").delete().eq("id", id);
    if (error) return setErr(error.message);
    setItems((xs) => (xs ?? []).filter((x) => x.id !== id));
  }

  if (!accountsEnabled)
    return (
      <main>
        <h1 className="page">My checks</h1>
        <p className="lede">Accounts are switched off here. Your checks stay in this browser under My contracts.</p>
      </main>
    );

  if (!ready) return <main />;

  if (!user)
    return (
      <main>
        <h1 className="page">My checks</h1>
        <p className="lede">Sign in to see the checks you saved. You never need an account to check a contract.</p>
        <div className="card" style={{ maxWidth: 420 }}>
          <SignInForm />
        </div>
      </main>
    );

  return (
    <main>
      <h1 className="page">My checks</h1>
      <p className="lede">{SAVE_NOTE}</p>
      {err && <p className="err" role="alert">{err}</p>}
      {items === null ? (
        <p className="muted">Loading…</p>
      ) : items.length === 0 ? (
        <div className="card empty">
          <h2 className="sub">No saved checks yet</h2>
          <p className="muted">Check a contract, then press Save to my checks under the results.</p>
          <a className="btn" href="/">
            Check a contract
          </a>
        </div>
      ) : (
        <ul className="checks">
          {items.map((x) => (
            <li key={x.id} className="card">
              <div className="row" style={{ marginTop: 0, justifyContent: "space-between" }}>
                <div>
                  <h2 className="sub" style={{ margin: 0 }}>{x.title || TYPE[x.contract_type ?? ""] || "Check"}</h2>
                  <span className="muted">
                    {new Date(x.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} ·{" "}
                    {x.summary.flags.length} flag(s)
                  </span>
                </div>
                <div className="row" style={{ marginTop: 0 }}>
                  <button className="ghost small" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}>
                    {open === x.id ? "Close" : "Open"}
                  </button>
                  <button className="ghost small" onClick={() => remove(x.id)}>
                    Delete
                  </button>
                </div>
              </div>
              {open === x.id &&
                (x.summary.flags.length === 0 ? (
                  <p className="muted">No clauses were flagged in this check.</p>
                ) : (
                  x.summary.flags.map((f, i) => (
                    <div key={i} className="flag-item">
                      <b>{f.title || f.rule}</b>
                      {f.law && <div className="muted">{f.law}</div>}
                      {f.quote && <blockquote>{f.quote}</blockquote>}
                      {f.fair && (
                        <p style={{ fontSize: 14, margin: "6px 0 0" }}>
                          <b>Fair wording:</b> {f.fair}
                        </p>
                      )}
                    </div>
                  ))
                ))}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
