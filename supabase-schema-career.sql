-- 진로계획(Career) — Supabase 스키마
-- 프로젝트: cacwwljcavdkcwxptezh (일본어 웹앱과 같은 프로젝트, 별도 테이블)

create table if not exists public.career_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.career_state enable row level security;

drop policy if exists "career_state_self_select" on public.career_state;
create policy "career_state_self_select" on public.career_state
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "career_state_self_insert" on public.career_state;
create policy "career_state_self_insert" on public.career_state
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "career_state_self_update" on public.career_state;
create policy "career_state_self_update" on public.career_state
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "career_state_self_delete" on public.career_state;
create policy "career_state_self_delete" on public.career_state
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.career_state to authenticated;
revoke all on public.career_state from anon;
