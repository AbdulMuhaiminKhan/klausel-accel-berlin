"use client";
import { useState } from "react";
import { Marked } from "./Marked";
import { Status } from "./icons";

export type DemoFlag = { clause: string; quote: string; title: string; severity: "high" | "medium"; why: string; law: string };
export type Demo = {
  id: string;
  text: string;
  type: "rental" | "employment" | "subscription";
  tab: string;
  title: string;
  clauses: { id: string; text: string }[];
  flags: DemoFlag[];
};

// Real product content, no model call: our own labels on invented contracts.
export default function HeroDemo({ demos, onTry }: { demos: Demo[]; onTry: (demo: Demo) => void }) {
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState<string | null>(demos[0]?.flags[0]?.clause ?? null);
  const d = demos[at];
  if (!d) return null;

  return (
    <div className="demo">
      <div className="foldertabs" role="group" aria-label="Example contract">
        {demos.map((x, i) => (
          <button
            key={x.type}
            aria-pressed={i === at}
            onClick={() => {
              setAt(i);
              setOpen(x.flags[0]?.clause ?? null);
            }}
          >
            {x.tab}
          </button>
        ))}
      </div>
      <div className="paper" key={d.type}>
        <p className="papertitle" lang="de">
          {d.title}
        </p>
        <ol className="lines">
          {d.clauses.map((c) => {
            const flags = d.flags.filter((f) => f.clause === c.id);
            if (!flags.length)
              return (
                <li key={c.id} lang="de">
                  <Marked text={c.text} marks={[]} />
                </li>
              );
            const isOpen = open === c.id;
            return (
              <li key={c.id}>
                <button className="line" lang="de" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.id)}>
                  <Marked text={c.text} marks={flags} />
                </button>
                {isOpen && (
                  <div className="pennote">
                    {flags.map((f) => (
                      <div key={f.title}>
                        <Status level={f.severity}>{f.severity === "high" ? "Likely invalid" : "Check this"}</Status>
                        <p>
                          <b>{f.title}.</b> {f.why} <span className="law">{f.law}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <div className="paperfoot">
          <span>Invented contract, shortened. Press a marked clause.</span>
          <button className="linkish" onClick={() => onTry(d)}>
            Check the full version
          </button>
        </div>
      </div>
    </div>
  );
}
