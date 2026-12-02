-- Migration: Allow 'abstain' in proposal_votes and add funding totals RPC
alter table public.proposal_votes
  drop constraint if exists proposal_votes_choice_check;

alter table public.proposal_votes
  add constraint proposal_votes_choice_check
  check (choice in ('for', 'against', 'abstain'));

create or replace function public.get_proposal_funding_totals()
returns table (proposal_id uuid, total_pledged_eur numeric)
language sql
security definer
set search_path = public
as $$
  select
    cp.proposal_id,
    coalesce(sum(cp.amount_eur), 0)::numeric as total_pledged_eur
  from public.capital_pledges cp
  where cp.status in ('Pledged', 'Escrowed', 'Committed')
  group by cp.proposal_id;
$$;
