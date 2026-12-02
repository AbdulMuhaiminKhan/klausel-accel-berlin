// RLS round trip against the configured Supabase project. Reads NEXT_PUBLIC_SUPABASE_* from .env.local.
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL, key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY missing in .env.local");
const ok = (name: string, pass: boolean, extra = "") => console.log(`${pass ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);

const email = process.argv[2] ?? "test+klausel@example.com";
const password = randomBytes(18).toString("base64url");
const user = createClient(url, key, { auth: { persistSession: false } });
let { error } = await user.auth.signUp({ email, password });
if (error) ({ error } = await user.auth.signInWithPassword({ email, password }));
ok("sign up and session", !error && !!(await user.auth.getSession()).data.session, error?.message);

const ins = await user.from("saved_checks").insert({ contract_type: "rental", title: "Test", summary: { flags: [{ rule: "R1", title: "t", law: "l", quote: "q" }] } }).select("id").single();
ok("insert", !ins.error, ins.error?.message);
const id = ins.data?.id;
const read = await user.from("saved_checks").select("*").eq("id", id);
ok("read back", read.data?.length === 1, read.error?.message);
const anon = createClient(url, key, { auth: { persistSession: false } });
const leak = await anon.from("saved_checks").select("*").eq("id", id);
ok("anon client cannot read (RLS)", (leak.data?.length ?? 0) === 0, leak.error?.message);
const del = await user.from("saved_checks").delete().eq("id", id);
const gone = await user.from("saved_checks").select("id").eq("id", id);
ok("delete", !del.error && gone.data?.length === 0, del.error?.message);
