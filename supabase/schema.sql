-- Legendary Alliance Shared Database Schema (Web + React Native)
create extension if not exists "uuid-ossp";

-- 1. Member Profiles & KYC Status
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique not null,
  phone_number text,
  city text,
  country text,
  loyalty_points integer not null default 0,
  loyalty_tier text not null default 'Bronze' check (loyalty_tier in ('Bronze', 'Silver', 'Gold', 'Founding Partner')),
  membership_tier text not null default 'Bronze' check (membership_tier in ('Bronze', 'Silver', 'Gold', 'Founding Partner')),
  onboarding_completed boolean not null default false,
  kyc_status text not null default 'Pending' check (kyc_status in ('Pending', 'Under Review', 'Verified')),
  kyc_document_type text,
  kyc_document_country text,
  kyc_document_last4 text,
  kyc_submitted_at timestamptz,
  referral_code text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Asset Acquisition Proposals (Clubs, Training Facilities, Hospitality, Football Tech)
create table if not exists public.asset_proposals (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  category text not null check (category in ('Football Club', 'Training Facility', 'Hospitality Venue', 'Football Technology')),
  location text not null,
  target_budget_eur numeric(14,2) not null,
  summary text not null,
  proposed_by uuid references public.profiles(id) on delete set null,
  status text not null default 'Active Vote' check (status in ('Active Vote', 'Due Diligence', 'Approved')),
  created_at timestamptz not null default now()
);

create table if not exists public.proposal_votes (
  id uuid primary key default uuid_generate_v4(),
  proposal_id uuid not null references public.asset_proposals(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  choice text not null check (choice in ('for', 'against', 'abstain')),
  created_at timestamptz not null default now(),
  unique (proposal_id, member_id)
);

-- 3. News Briefs & Business Newsletters
create table if not exists public.news_briefs (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  category text not null,
  summary text not null,
  image_url text,
  featured boolean not null default false,
  published_at timestamptz not null default now()
);

-- 4. Personalized Followed Clubs & National Teams
create table if not exists public.member_followed_teams (
  id uuid primary key default uuid_generate_v4(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  team_code text not null,
  team_name text not null,
  team_type text not null check (team_type in ('Club', 'National Team')),
  hub_city text not null,
  created_at timestamptz not null default now(),
  unique (member_id, team_code)
);

-- 5. Community Chat & Live Conferencing Rooms
create table if not exists public.chat_messages (
  id uuid primary key default uuid_generate_v4(),
  channel text not null default 'general',
  sender_id uuid references public.profiles(id) on delete set null,
  sender_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.conference_rooms (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  host_name text not null,
  topic text not null,
  scheduled_time text not null,
  status text not null default 'Upcoming' check (status in ('Live Now', 'Upcoming')),
  created_at timestamptz not null default now()
);

-- 6. Member Contributions & Capital Pledges
create table if not exists public.contributions (
  id uuid primary key default uuid_generate_v4(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  proposal_id uuid references public.asset_proposals(id) on delete set null,
  recipient_name text not null,
  amount_eur numeric(12,2) not null check (amount_eur > 0),
  purpose text not null,
  status text not null default 'Completed',
  created_at timestamptz not null default now()
);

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

-- 7. Automatic Profile Creation on Auth Signup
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

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.asset_proposals enable row level security;
alter table public.proposal_votes enable row level security;
alter table public.news_briefs enable row level security;
alter table public.member_followed_teams enable row level security;
alter table public.chat_messages enable row level security;
alter table public.conference_rooms enable row level security;
alter table public.contributions enable row level security;
alter table public.capital_pledges enable row level security;

-- RLS Policies: Profiles (own row read/insert/update only)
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

-- RLS Policies: Asset Proposals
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

-- RLS Policies: Proposal Votes (read totals + cast/update/delete own vote)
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

-- RLS Policies: Contributions & Capital Pledges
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
  with check (auth.uid() = member_id);

-- RLS Policies: News, Conferences & Chat
drop policy if exists "Public read news" on public.news_briefs;
create policy "Public read news" on public.news_briefs for select using (true);

drop policy if exists "Public read conferences" on public.conference_rooms;
create policy "Public read conferences" on public.conference_rooms for select using (true);

drop policy if exists "Authenticated chat read" on public.chat_messages;
create policy "Authenticated chat read" on public.chat_messages for select using (auth.role() = 'authenticated');

drop policy if exists "Authenticated chat insert" on public.chat_messages;
create policy "Authenticated chat insert" on public.chat_messages for insert with check (auth.role() = 'authenticated');