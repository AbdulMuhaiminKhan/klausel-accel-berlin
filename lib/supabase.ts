"use client";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Accounts are optional: without these env vars every account UI renders nothing.
export const accountsEnabled = Boolean(URL && KEY);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  if (!accountsEnabled) return null;
  if (!client) client = createClient(URL!, KEY!);
  return client;
}

export function useUser(): { user: User | null; ready: boolean } {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    sb.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setReady(true);
    });
    const { data } = sb.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return { user, ready };
}

export type SavedFlag = { rule: string; title: string; law: string; quote: string; fair?: string };
export type SavedSummary = { flags: SavedFlag[] };
export type SavedCheck = { id: string; created_at: string; contract_type: string | null; title: string | null; summary: SavedSummary };

export const clip = (s: string | undefined | null, n = 300) => (s ?? "").slice(0, n);
