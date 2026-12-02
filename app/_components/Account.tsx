"use client";
import Link from "next/link";
import { useState } from "react";
import { accountsEnabled, clip, supabase, useUser, type SavedFlag } from "@/lib/supabase";

export const SAVE_NOTE = "If you sign in and press Save, only the list of flags is stored (Supabase, Frankfurt). Delete it any time.";

export function SignInForm({ onDone }: { onDone?: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function go(mode: "in" | "up") {
    const sb = supabase();
    if (!sb) return;
    setErr("");
    if (!email.includes("@")) return setErr("Enter your e-mail address.");
    if (password.length < 6) return setErr("The password needs at least 6 characters.");
    setBusy(true);
    const { error } =
      mode === "up" ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setErr(error.message);
    onDone?.();
  }

  return (
    <form className="signin" onSubmit={(e) => (e.preventDefault(), go("in"))}>
      <label>
        E-mail
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Password
        <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <div className="row" style={{ marginTop: 4 }}>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "One moment…" : "Sign in"}
        </button>
        <button className="ghost" type="button" disabled={busy} onClick={() => go("up")}>
          Create account
        </button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <p className="muted">{SAVE_NOTE}</p>
    </form>
  );
}

export function AccountMenu() {
  const { user } = useUser();
  const [open, setOpen] = useState(false);
  if (!accountsEnabled) return null;
  if (user)
    return (
      <div className="acct">
        <Link href="/account" className="acct-mail" title="My checks">
          {user.email}
        </Link>
        <button className="ghost small" onClick={() => supabase()?.auth.signOut()}>
          Sign out
        </button>
      </div>
    );
  return (
    <div className="acct">
      <button className="ghost small" aria-expanded={open} onClick={() => setOpen(!open)}>
        Sign in
      </button>
      {open && (
        <div className="acct-pop card">
          <SignInForm onDone={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

type Flagish = { flag: string | null; quote: string; clause: string; info: { title: string; law: string } | null };
type Fair = { clause: string; german: string };

// Saves only a summary: rule id, title, law, quote (300 chars) and any fair wording. Never the contract text.
export function SaveCheck({ type, title, flags, fair }: { type: string; title: string; flags: Flagish[]; fair: Fair[] }) {
  const { user } = useUser();
  const [state, setState] = useState<"idle" | "busy" | "done" | "err">("idle");
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);
  if (!accountsEnabled) return null;

  if (!user)
    return (
      <div className="savecheck">
        <button className="linkish" onClick={() => setOpen(!open)} aria-expanded={open}>
          Sign in to save this check
        </button>
        {open && (
          <div className="card" style={{ marginTop: 10, maxWidth: 420 }}>
            <SignInForm onDone={() => setOpen(false)} />
          </div>
        )}
      </div>
    );

  async function save() {
    const sb = supabase();
    if (!sb) return;
    setState("busy");
    const summary: { flags: SavedFlag[] } = {
      flags: flags
        .filter((f) => f.flag)
        .map((f) => {
          const fw = fair.find((r) => r.clause === f.clause);
          return {
            rule: f.flag!,
            title: clip(f.info?.title),
            law: clip(f.info?.law),
            quote: clip(f.quote),
            ...(fw ? { fair: clip(fw.german, 2000) } : {}),
          };
        }),
    };
    const { error } = await sb.from("saved_checks").insert({ contract_type: type, title: clip(title, 120), summary });
    if (error) {
      setErr(error.message);
      setState("err");
    } else setState("done");
  }

  return (
    <div className="savecheck row">
      <button className="ghost" disabled={state === "busy" || state === "done"} onClick={save}>
        {state === "done" ? "Saved" : state === "busy" ? "Saving…" : "Save to my checks"}
      </button>
      {state === "done" && <Link href="/account">Open my checks</Link>}
      {state === "err" && <span className="err" role="alert">Could not save: {err}</span>}
      <span className="muted">Only the list of flags is saved, not the contract.</span>
    </div>
  );
}
