-- Bruno tester build: run this once in Supabase -> SQL Editor -> New query -> Run.
-- Before testing: Authentication -> Sign In / Providers -> turn ON "Allow anonymous sign-ins".

create table if not exists public.backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tester_code text, app_version text,
  data jsonb not null check (pg_column_size(data) < 6000000),
  updated_at timestamptz default now()
);
create table if not exists public.events (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tester_code text, app_version text,
  name text not null check (char_length(name) < 60),
  props jsonb, at timestamptz default now()
);
create table if not exists public.feedback (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tester_code text, app_version text, screen text, kind text,
  rating int check (rating between 1 and 5),
  message text not null check (char_length(message) <= 4000),
  ua text, at timestamptz default now()
);
create table if not exists public.shares (
  token text primary key check (char_length(token) between 20 and 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 6000000),
  expires_at timestamptz not null,
  created_at timestamptz default now(), updated_at timestamptz default now(),
  views int default 0, last_viewed timestamptz
);
create table if not exists public.share_files (
  token text not null references public.shares(token) on delete cascade,
  doc_id text not null,
  image text not null check (char_length(image) < 4500000),
  primary key (token, doc_id)
);

alter table public.backups enable row level security;
alter table public.events enable row level security;
alter table public.feedback enable row level security;
alter table public.shares enable row level security;
alter table public.share_files enable row level security;

-- your project doesn't expose new tables to the API automatically, so grant access explicitly
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.backups, public.events, public.feedback, public.shares, public.share_files to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- each tester can only touch their own rows
create policy "own backups" on public.backups for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own events" on public.events for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own feedback" on public.feedback for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own shares" on public.shares for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own share files" on public.share_files for all to authenticated
  using (exists (select 1 from public.shares s where s.token = share_files.token and s.user_id = auth.uid()))
  with check (exists (select 1 from public.shares s where s.token = share_files.token and s.user_id = auth.uid()));

-- the vet page reads one shared record by its secret token, nothing else
create or replace function public.get_share(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.shares;
begin
  select * into r from public.shares where token = p_token and expires_at > now();
  if not found then return null; end if;
  update public.shares set views = views + 1, last_viewed = now() where token = p_token;
  return jsonb_build_object('data', r.data, 'expires_at', r.expires_at, 'created_at', r.created_at);
end $$;

create or replace function public.get_share_file(p_token text, p_doc text) returns text
language sql security definer set search_path = public as $$
  select f.image from public.share_files f join public.shares s on s.token = f.token
  where f.token = p_token and f.doc_id = p_doc and s.expires_at > now() limit 1;
$$;

revoke all on function public.get_share(text) from public;
revoke all on function public.get_share_file(text, text) from public;
grant execute on function public.get_share(text) to anon, authenticated;
grant execute on function public.get_share_file(text, text) to anon, authenticated;
