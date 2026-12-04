-- Shared web/Expo backend hardening for member tiers, acquisition funding and votes.
-- Run after the existing migrations in Supabase SQL Editor.

create extension if not exists pgcrypto;

-- Protect server-managed status and points from self-service profile updates.
create or replace function public.protect_member_profile_status()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.role() <> 'service_role' then
    new.loyalty_points := old.loyalty_points;
    new.loyalty_tier := old.loyalty_tier;
    new.membership_tier := old.membership_tier;
    new.kyc_status := old.kyc_status;
    new.kyc_document_type := old.kyc_document_type;
    new.kyc_document_country := old.kyc_document_country;
    new.kyc_document_last4 := old.kyc_document_last4;
    new.kyc_submitted_at := old.kyc_submitted_at;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_protect_member_profile_status on public.profiles;
create trigger trg_protect_member_profile_status before update on public.profiles
for each row execute function public.protect_member_profile_status();

-- Only aggregate funding is public to authenticated members; ledger rows remain private.
create or replace function public.get_proposal_funding_totals()
returns table(proposal_id uuid, total_pledged_eur numeric)
language sql stable security definer set search_path = public as $$
  select cp.proposal_id, coalesce(sum(cp.amount_eur), 0)::numeric
  from public.capital_pledges cp
  where cp.status in ('Pledged', 'Escrowed', 'Committed')
  group by cp.proposal_id;
$$;
revoke all on function public.get_proposal_funding_totals() from public;
grant execute on function public.get_proposal_funding_totals() to authenticated;

-- Idempotent policies: members see public targets and totals, but only their own ledger rows.
-- Compatibility ledger used by the existing contribution-service in the web app.
create table if not exists public.member_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  contribution_type text not null check (contribution_type in ('ASSET_PLEDGE','ANNUAL_DUES','FOUNDING_SYNDICATE','COMMUNITY_PATRONAGE')),
  target_asset_name text not null,
  target_asset_id uuid references public.asset_proposals(id) on delete set null,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'EUR',
  status text not null default 'PENDING' check (status in ('PENDING','COMPLETED','CANCELLED','REFUNDED')),
  payment_method text not null,
  transaction_reference text not null unique,
  disclaimer_accepted boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.asset_proposals enable row level security;
alter table public.proposal_votes enable row level security;
alter table public.capital_pledges enable row level security;
alter table public.contributions enable row level security;
alter table public.member_contributions enable row level security;

drop policy if exists "Authenticated read proposals" on public.asset_proposals;
create policy "Authenticated read proposals" on public.asset_proposals
for select to authenticated using (true);
drop policy if exists "Authenticated create own proposals" on public.asset_proposals;
create policy "Authenticated create own proposals" on public.asset_proposals
for insert to authenticated with check (auth.uid() = proposed_by);

drop policy if exists "Authenticated read proposal votes" on public.proposal_votes;
create policy "Authenticated read proposal votes" on public.proposal_votes
for select to authenticated using (true);
drop policy if exists "Authenticated cast own vote" on public.proposal_votes;
create policy "Authenticated cast own vote" on public.proposal_votes
for insert to authenticated with check (auth.uid() = member_id);
drop policy if exists "Authenticated update own vote" on public.proposal_votes;
create policy "Authenticated update own vote" on public.proposal_votes
for update to authenticated using (auth.uid() = member_id) with check (auth.uid() = member_id);
drop policy if exists "Authenticated delete own vote" on public.proposal_votes;
create policy "Authenticated delete own vote" on public.proposal_votes
for delete to authenticated using (auth.uid() = member_id);

drop policy if exists "Authenticated read own capital pledges" on public.capital_pledges;
create policy "Authenticated read own capital pledges" on public.capital_pledges
for select to authenticated using (auth.uid() = member_id);
drop policy if exists "Authenticated create own capital pledges" on public.capital_pledges;
create policy "Authenticated create own capital pledges" on public.capital_pledges
for insert to authenticated with check (auth.uid() = member_id and status in ('Pledged', 'Escrowed'));
drop policy if exists "Authenticated update own active capital pledges" on public.capital_pledges;
create policy "Authenticated update own active capital pledges" on public.capital_pledges
for update to authenticated using (auth.uid() = member_id and status in ('Pledged','Escrowed'))
with check (auth.uid() = member_id and status in ('Pledged','Escrowed'));

drop policy if exists "Authenticated read own contributions" on public.contributions;
create policy "Authenticated read own contributions" on public.contributions
for select to authenticated using (auth.uid() = member_id);
drop policy if exists "Authenticated create own contributions" on public.contributions;
create policy "Authenticated create own contributions" on public.contributions
for insert to authenticated with check (auth.uid() = member_id);

drop policy if exists "Members read own contribution ledger" on public.member_contributions;
create policy "Members read own contribution ledger" on public.member_contributions
for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Members create own contribution ledger" on public.member_contributions;
create policy "Members create own contribution ledger" on public.member_contributions
for insert to authenticated with check (auth.uid() = user_id and disclaimer_accepted);

create index if not exists capital_pledges_proposal_status_idx
  on public.capital_pledges(proposal_id, status);
create index if not exists proposal_votes_proposal_choice_idx
  on public.proposal_votes(proposal_id, choice);
