-- Add the signup terms ledger to the shared schema baseline used by web and Expo.
create table if not exists public.terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null,
  club_nature_acknowledged boolean not null check (club_nature_acknowledged),
  non_investment_acknowledged boolean not null check (non_investment_acknowledged),
  proposal_framework_acknowledged boolean not null check (proposal_framework_acknowledged),
  ip_address text,
  user_agent text,
  accepted_at timestamptz not null default now(),
  constraint terms_acceptances_user_version_key unique (user_id, terms_version)
);

alter table public.terms_acceptances enable row level security;
drop policy if exists "Members read own terms acceptance" on public.terms_acceptances;
create policy "Members read own terms acceptance" on public.terms_acceptances
for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Members insert own terms acceptance" on public.terms_acceptances;
create policy "Members insert own terms acceptance" on public.terms_acceptances
for insert to authenticated with check (auth.uid() = user_id);
