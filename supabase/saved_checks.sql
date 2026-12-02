-- Optional accounts: one row per saved check, summary only (never the contract text).
create table if not exists public.saved_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz default now(),
  contract_type text,
  title text,
  summary jsonb not null
);
alter table public.saved_checks enable row level security;
create policy "own rows: select" on public.saved_checks for select to authenticated using (user_id = auth.uid());
create policy "own rows: insert" on public.saved_checks for insert to authenticated with check (user_id = auth.uid());
create policy "own rows: delete" on public.saved_checks for delete to authenticated using (user_id = auth.uid());
