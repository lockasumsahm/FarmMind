-- FarmMind private cloud storage. Run only on the dedicated FarmMind project.
create table if not exists public.farmmind_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('workspace','scan')),
  title text not null check (char_length(title) between 1 and 160),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 1000000),
  created_at timestamptz not null default now()
);
create index if not exists farmmind_records_owner_created_idx on public.farmmind_records (user_id, created_at desc);
alter table public.farmmind_records enable row level security;
revoke all on public.farmmind_records from public, anon, authenticated;
grant select, insert, delete on public.farmmind_records to authenticated;
create policy farmmind_records_read_own on public.farmmind_records for select to authenticated using ((select auth.uid()) = user_id);
create policy farmmind_records_insert_own on public.farmmind_records for insert to authenticated with check ((select auth.uid()) = user_id);
create policy farmmind_records_delete_own on public.farmmind_records for delete to authenticated using ((select auth.uid()) = user_id);
