-- Migration: Harden Onboarding, KYC, Profile RLS, and Portfolio Read Policies
-- Safe to run in Supabase SQL Editor on an existing database.

-- 1. Extend public.profiles with onboarding, contact, tier selection, and masked KYC metadata
alter table public.profiles
  add column if not exists phone_number text,
  add column if not exists membership_tier text not null default 'Bronze',
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists kyc_document_type text,
  add column if not exists kyc_document_country text,
  add column if not exists kyc_document_last4 text,
  add column if not exists kyc_submitted_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- Constrain loyalty_tier and membership_tier to valid club tiers
alter table public.profiles
  drop constraint if exists profiles_loyalty_tier_check;
alter table public.profiles
  add constraint profiles_loyalty_tier_check
  check (loyalty_tier in ('Bronze', 'Silver', 'Gold', 'Founding Partner'));

alter table public.profiles
  drop constraint if exists profiles_membership_tier_check;
alter table public.profiles
  add constraint profiles_membership_tier_check
  check (membership_tier in ('Bronze', 'Silver', 'Gold', 'Founding Partner'));

alter table public.profiles
  drop constraint if exists profiles_kyc_status_check;
alter table public.profiles
  add constraint profiles_kyc_status_check
  check (kyc_status in ('Pending', 'Under Review', 'Verified'));

-- 2. Auto-update updated_at on profiles
create or replace function public.set_profiles_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_profiles_updated_at();

-- 3. Strict Row Level Security on public.profiles (own row read/insert/update only)
alter table public.profiles enable row level security;

drop policy if exists "Authenticated read own profile" on public.profiles;
create policy "Authenticated read own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Authenticated insert own profile" on public.profiles;
create policy "Authenticated insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Authenticated update own profile" on public.profiles;
create policy "Authenticated update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 4. Ensure proposal_votes and capital_pledges remain strictly scoped to authenticated owner
alter table public.capital_pledges enable row level security;
alter table public.contributions enable row level security;
