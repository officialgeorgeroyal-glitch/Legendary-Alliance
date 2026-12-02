-- Migration: Strict RLS, Auth Signup Profile Trigger, and Capital Pledges
-- Safe to run in Supabase SQL Editor on an existing database.

-- 1. Ensure capital_pledges table exists (linked to profiles and asset_proposals)
create table if not exists public.capital_pledges (
  id uuid primary key default uuid_generate_v4(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  proposal_id uuid not null references public.asset_proposals(id) on delete cascade,
  amount_eur numeric(14,2) not null check (amount_eur > 0),
  status text not null default 'Pledged' check (status in ('Pledged', 'Escrowed', 'Committed', 'Cancelled', 'Refunded')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Link contributions to asset_proposals if not already linked
alter table public.contributions
  add column if not exists proposal_id uuid references public.asset_proposals(id) on delete set null;

-- 2. Automatic Profile Creation on Auth Signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  generated_referral text;
  resolved_name text;
begin
  generated_referral := 'LA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  resolved_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Alliance Member'
  );

  insert into public.profiles (
    id,
    full_name,
    email,
    city,
    country,
    loyalty_points,
    loyalty_tier,
    kyc_status,
    referral_code
  )
  values (
    new.id,
    resolved_name,
    coalesce(new.email, new.id::text || '@member.legendaryalliance.local'),
    nullif(trim(new.raw_user_meta_data->>'city'), ''),
    nullif(trim(new.raw_user_meta_data->>'country'), ''),
    0,
    'Bronze',
    'Pending',
    generated_referral
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.asset_proposals enable row level security;
alter table public.proposal_votes enable row level security;
alter table public.contributions enable row level security;
alter table public.capital_pledges enable row level security;

-- 4. Strict RLS Policies: Profiles
drop policy if exists "Users can view their own profile or public directory" on public.profiles;
drop policy if exists "Users can insert their own profile" on public.profiles;
drop policy if exists "Users can update their own profile fields" on public.profiles;
drop policy if exists "Authenticated read own profile" on public.profiles;
create policy "Authenticated read own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Authenticated update own profile" on public.profiles;
create policy "Authenticated update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 5. Strict RLS Policies: Asset Proposals
drop policy if exists "Public read proposals" on public.asset_proposals;
drop policy if exists "Authenticated read proposals" on public.asset_proposals;
create policy "Authenticated read proposals"
  on public.asset_proposals for select
  to authenticated
  using (true);

drop policy if exists "Authenticated create proposals" on public.asset_proposals;
drop policy if exists "Authenticated create own proposals" on public.asset_proposals;
create policy "Authenticated create own proposals"
  on public.asset_proposals for insert
  to authenticated
  with check (auth.uid() = proposed_by);

drop policy if exists "Authenticated update own active proposals" on public.asset_proposals;
create policy "Authenticated update own active proposals"
  on public.asset_proposals for update
  to authenticated
  using (
    auth.uid() = proposed_by
    and status in ('Due Diligence', 'Active Vote')
  )
  with check (
    auth.uid() = proposed_by
    and status in ('Due Diligence', 'Active Vote')
  );

-- 6. Strict RLS Policies: Proposal Votes
drop policy if exists "Authenticated vote" on public.proposal_votes;
drop policy if exists "Authenticated read proposal votes" on public.proposal_votes;
create policy "Authenticated read proposal votes"
  on public.proposal_votes for select
  to authenticated
  using (true);

drop policy if exists "Authenticated cast own vote" on public.proposal_votes;
create policy "Authenticated cast own vote"
  on public.proposal_votes for insert
  to authenticated
  with check (auth.uid() = member_id);

drop policy if exists "Authenticated update own vote" on public.proposal_votes;
create policy "Authenticated update own vote"
  on public.proposal_votes for update
  to authenticated
  using (auth.uid() = member_id)
  with check (auth.uid() = member_id);

drop policy if exists "Authenticated delete own vote" on public.proposal_votes;
create policy "Authenticated delete own vote"
  on public.proposal_votes for delete
  to authenticated
  using (auth.uid() = member_id);

-- 7. Strict RLS Policies: Contributions & Capital Pledges
drop policy if exists "Authenticated read own contributions" on public.contributions;
create policy "Authenticated read own contributions"
  on public.contributions for select
  to authenticated
  using (auth.uid() = member_id);

drop policy if exists "Authenticated create own contributions" on public.contributions;
create policy "Authenticated create own contributions"
  on public.contributions for insert
  to authenticated
  with check (auth.uid() = member_id);

drop policy if exists "Authenticated read own capital pledges" on public.capital_pledges;
create policy "Authenticated read own capital pledges"
  on public.capital_pledges for select
  to authenticated
  using (auth.uid() = member_id);

drop policy if exists "Authenticated create own capital pledges" on public.capital_pledges;
create policy "Authenticated create own capital pledges"
  on public.capital_pledges for insert
  to authenticated
  with check (auth.uid() = member_id);

drop policy if exists "Authenticated update own active capital pledges" on public.capital_pledges;
create policy "Authenticated update own active capital pledges"
  on public.capital_pledges for update
  to authenticated
  using (
    auth.uid() = member_id
    and status in ('Pledged', 'Escrowed')
  )
  with check (
    auth.uid() = member_id
  );
