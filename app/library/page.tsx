"use client";
import { accountsEnabled } from "@/lib/supabase";
import { SAVE_NOTE } from "../_components/Account";
import { useEffect, useState } from "react";
import { lawLink } from "@/lib/sources";
import { loadLibrary, removeFromLibrary, type Saved, TYPE_LABEL } from "@/lib/ui";

export default function Library() {
  const [items, setItems] = useState<Saved[] | null>(null);
  useEffect(() => {
    setItems(loadLibrary());
  }, []);

  if (items === null) return <main />;
  const total = items.reduce((a, x) => a + x.flags.length, 0);
  const counts = new Map<string, number>();
  const ids = new Map<string, string | null>();
  for (const x of items)
    for (const f of x.flags) {
      counts.set(f.title, (counts.get(f.title) ?? 0) + 1);
      if (!ids.get(f.title)) ids.set(f.title, f.flag);
    }
  const common = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const riskiest = [...items].sort(
    (a, b) => b.flags.filter((f) => f.severity === "high").length - a.flags.filter((f) => f.severity === "high").length,
  )[0];

  function open(x: Saved) {
    try {
      localStorage.setItem("klausel.open", JSON.stringify({ text: x.text, type: x.type }));
    } catch {}
    location.href = "/";
  }

  return (
    <main>
      <div className="pagehead">
        <div className="wrap">
      <h1>My contracts</h1>
      <p className="lede">Every contract you check is kept here, in this browser only. Nothing goes to a server.{accountsEnabled ? " " + SAVE_NOTE : ""}</p>
        </div>
      </div>
      <div className="wrap body">

      {items.length === 0 ? (
        <div className="white reading">
          <h2>No contracts yet</h2>
          <p style={{ marginBottom: 20 }}>Check a lease, job contract or subscription and it appears here, so you can come back to it.</p>
          <a className="btn" href="/#check">
            Check a contract
          </a>
        </div>
      ) : (
        <>
          <p className="summaryline">
            <b>{items.length}</b> contract{items.length > 1 ? "s" : ""} checked, <b>{total}</b> clause{total === 1 ? "" : "s"} to
            push back on
            {riskiest && riskiest.flags.length > 0 && (
              <>
                . Most at stake: <b>{riskiest.name}</b>
              </>
            )}
            .
          </p>
          <div className="libgrid">
            <ul className="liblist">
              {items.map((x) => {
                const high = x.flags.filter((f) => f.severity === "high").length;
                return (
                  <li key={x.id}>
                    <button className="libitem" onClick={() => open(x)}>
                      <span className="libname">{x.name}</span>
                      <span className="muted">
                        {TYPE_LABEL[x.type]}, checked {new Date(x.savedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                      </span>
                      <span className="meter">
                        {high > 0 && <span className="status high">{high} likely invalid</span>}
                        {x.flags.length - high > 0 && <span className="status medium">{x.flags.length - high} to check</span>}
                        {x.flags.length === 0 && <span className="status ok">Looks fair</span>}
                      </span>
                    </button>
                    <button
                      className="linkish"
                      aria-label={`Remove ${x.name}`}
                      onClick={() => {
                        removeFromLibrary(x.id);
                        setItems(loadLibrary());
                      }}
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
            <aside className="white">
              <h2>Problems you keep meeting</h2>
              {common.length === 0 ? (
                <p className="muted">None so far.</p>
              ) : (
                <ol className="common">
                  {common.map(([t, n]) => (
                    <li key={t}>
                      <span>
                        {t}
                        {lawLink(ids.get(t)) && (
                          <>
                            {" "}
                            <a className="lawlink" href={lawLink(ids.get(t))!.url} target="_blank" rel="noopener noreferrer" title={lawLink(ids.get(t))!.title}>
                              Read the law
                            </a>
                          </>
                        )}
                      </span>
                      <b>{n}×</b>
                    </li>
                  ))}
                </ol>
              )}
            </aside>
          </div>
        </>
      )}
      </div>
    </main>
  );
}
