import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from './supabase/client';

let cachedWebSupabase: SupabaseClient | null = null;

function getDefaultWebSupabase(): SupabaseClient {
  if (!cachedWebSupabase) {
    cachedWebSupabase = createClient();
  }
  return cachedWebSupabase;
}

export type AssetCategory =
  | 'Football Club'
  | 'Training Facility'
  | 'Hospitality Venue'
  | 'Football Technology';

export type CategoryFilter =
  | 'All'
  | 'Football Club'
  | 'Training Facility'
  | 'Hospitality'
  | 'Football Tech';

export type ProposalStatus = 'Active Vote' | 'Due Diligence' | 'Approved';

export type VoteChoice = 'for' | 'against' | 'abstain';

export interface AssetProposal {
  id: string;
  title: string;
  category: AssetCategory;
  location: string;
  targetBudgetEur: number;
  pledgedEur: number;
  summary: string;
  proposedBy: string;
  proposedById?: string | null;
  status: ProposalStatus;
  votesFor: number;
  votesAgainst: number;
  votesAbstain: number;
  userVote?: VoteChoice | null;
  createdAt: string;
  imageUrl: string;
}

export interface CapitalPledgeRecord {
  id: string;
  proposalId: string;
  proposalTitle: string;
  proposalCategory: AssetCategory;
  amountEur: number;
  status: 'Pledged' | 'Escrowed' | 'Committed' | 'Cancelled' | 'Refunded';
  pledgeType: 'Non-Binding' | 'Active Commitment';
  notes?: string | null;
  createdAt: string;
}

export interface KeyValueStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const CATEGORY_IMAGE_MAP: Record<AssetCategory, string> = {
  'Football Club': '/images/football-club-matchball.jpg',
  'Training Facility': '/images/youth-training-academy.jpg',
  'Hospitality Venue': '/images/stadium-hospitality-suite.jpg',
  'Football Technology': '/images/football-technology-analysis.jpg',
};

export const CATEGORY_IMAGE_ALT: Record<AssetCategory, string> = {
  'Football Club': 'Football on a pitch with a softly blurred stadium background',
  'Training Facility': 'Modern football academy complex with training pitches',
  'Hospitality Venue': 'Private stadium hospitality lounge overlooking the pitch',
  'Football Technology': 'Performance analytics tablet and coaching notes beside a training pitch',
};

export const CATEGORY_DISPLAY_LABELS: Record<AssetCategory, string> = {
  'Football Club': 'Football Club',
  'Training Facility': 'Training Facility',
  'Hospitality Venue': 'Hospitality',
  'Football Technology': 'Football Tech',
};

export function matchesCategoryFilter(category: AssetCategory, filter: CategoryFilter): boolean {
  if (filter === 'All') return true;
  if (filter === 'Hospitality') return category === 'Hospitality Venue';
  if (filter === 'Football Tech') return category === 'Football Technology';
  return category === filter;
}

export const SEED_PROPOSALS: AssetProposal[] = [
  {
    id: 'PROP-201',
    title: 'Majority Stake in Portuguese Liga 3 Community Club',
    category: 'Football Club',
    location: 'Lisbon District, Portugal',
    targetBudgetEur: 1850000,
    pledgedEur: 1120000,
    summary:
      'Acquire a 65% controlling equity stake via regulated SPV, retaining existing academy pathways and matchday stadium concession rights.',
    proposedBy: 'George Royal',
    status: 'Active Vote',
    votesFor: 142,
    votesAgainst: 19,
    votesAbstain: 11,
    userVote: null,
    createdAt: '2026-11-24',
    imageUrl: '/images/football-club-matchball.jpg',
  },
  {
    id: 'PROP-202',
    title: 'West African High-Performance Youth & Scouting Complex',
    category: 'Training Facility',
    location: 'Accra, Ghana',
    targetBudgetEur: 920000,
    pledgedEur: 615000,
    summary:
      'Develop two FIFA-standard artificial turf pitches, sports science lab, and residential dormitories for U17-U21 talent.',
    proposedBy: 'Kofi Mensah',
    status: 'Active Vote',
    votesFor: 118,
    votesAgainst: 12,
    votesAbstain: 7,
    userVote: null,
    createdAt: '2026-11-23',
    imageUrl: '/images/youth-training-academy.jpg',
  },
  {
    id: 'PROP-203',
    title: 'Matchday VIP Hospitality & Fan Experience Lounge Network',
    category: 'Hospitality Venue',
    location: 'Porto & Lisbon, Portugal',
    targetBudgetEur: 480000,
    pledgedEur: 185000,
    summary:
      'Build revenue-sharing matchday hospitality suites with member ticket allocations and corporate sponsorship packages.',
    proposedBy: 'Mariam Diallo',
    status: 'Due Diligence',
    votesFor: 94,
    votesAgainst: 21,
    votesAbstain: 15,
    userVote: null,
    createdAt: '2026-11-21',
    imageUrl: '/images/stadium-hospitality-suite.jpg',
  },
  {
    id: 'PROP-204',
    title: 'AI Optical Match Tracking & Biometric Telemetry Platform',
    category: 'Football Technology',
    location: 'Remote / European Partner Clubs',
    targetBudgetEur: 310000,
    pledgedEur: 310000,
    summary:
      'Deploy automated multi-camera tactical analytics and injury-prevention telemetry across all Alliance partner clubs.',
    proposedBy: 'David Okafor',
    status: 'Approved',
    votesFor: 176,
    votesAgainst: 8,
    votesAbstain: 4,
    userVote: 'for',
    createdAt: '2026-11-18',
    imageUrl: '/images/football-technology-analysis.jpg',
  },
];

export const SEED_PLEDGES: CapitalPledgeRecord[] = [
  {
    id: 'PLG-101',
    proposalId: 'PROP-204',
    proposalTitle: 'AI Optical Match Tracking & Biometric Telemetry Platform',
    proposalCategory: 'Football Technology',
    amountEur: 5000,
    status: 'Committed',
    pledgeType: 'Active Commitment',
    notes: 'Founding syndicate tranche',
    createdAt: '2026-11-19',
  },
];

export function calculateApprovalPercentage(votesFor: number, votesAgainst: number): number {
  const total = votesFor + votesAgainst;
  if (total <= 0) return 0;
  return Math.round((votesFor / total) * 100);
}

export function calculateFundingPercentage(pledgedEur: number, targetBudgetEur: number): number {
  if (targetBudgetEur <= 0) return 0;
  return Math.min(100, Math.round((pledgedEur / targetBudgetEur) * 100));
}

export function applyMemberVote(
  proposals: AssetProposal[],
  proposalId: string,
  choice: VoteChoice
): AssetProposal[] {
  return proposals.map((item) => {
    if (item.id !== proposalId) return item;

    let votesFor = item.votesFor;
    let votesAgainst = item.votesAgainst;
    let votesAbstain = item.votesAbstain ?? 0;

    if (item.userVote === 'for') votesFor = Math.max(0, votesFor - 1);
    if (item.userVote === 'against') votesAgainst = Math.max(0, votesAgainst - 1);
    if (item.userVote === 'abstain') votesAbstain = Math.max(0, votesAbstain - 1);

    if (item.userVote === choice) {
      return {
        ...item,
        votesFor,
        votesAgainst,
        votesAbstain,
        userVote: null,
      };
    }

    if (choice === 'for') votesFor += 1;
    if (choice === 'against') votesAgainst += 1;
    if (choice === 'abstain') votesAbstain += 1;

    return {
      ...item,
      votesFor,
      votesAgainst,
      votesAbstain,
      userVote: choice,
    };
  });
}

export function loadProposals(storage?: KeyValueStorageAdapter): AssetProposal[] {
  if (!storage) return SEED_PROPOSALS;
  return SEED_PROPOSALS;
}

export function saveProposals(proposals: AssetProposal[], storage?: KeyValueStorageAdapter): void {
  if (!storage) return;
  return;
}

export function resetProposals(_storage?: KeyValueStorageAdapter): AssetProposal[] {
  return SEED_PROPOSALS;
}

// --- Live Supabase Functions (asset_proposals, proposal_votes, capital_pledges) ---

export async function fetchLiveProposals(
  client: SupabaseClient = getDefaultWebSupabase()
): Promise<AssetProposal[]> {
  const [{ data: proposals, error: pErr }, { data: votes, error: vErr }, { data: auth }] =
    await Promise.all([
      client.from('asset_proposals').select('*').order('created_at', { ascending: false }),
      client.from('proposal_votes').select('proposal_id, member_id, choice'),
      client.auth.getUser(),
    ]);

  if (pErr) throw pErr;
  if (vErr) throw vErr;

  if (!proposals || proposals.length === 0) {
    return [];
  }

  let fundingMap = new Map<string, number>();
  const { data: fundingRows } = await client.rpc('get_proposal_funding_totals');
  if (Array.isArray(fundingRows)) {
    for (const row of fundingRows) {
      fundingMap.set(String(row.proposal_id), Number(row.total_pledged_eur ?? 0));
    }
  }

  const userId = auth.user?.id;

  return proposals.map((row: any) => {
    const category = (row.category as AssetCategory) || 'Football Club';
    const rowVotes = (votes ?? []).filter((v: any) => v.proposal_id === row.id);
    const myVote = rowVotes.find((v: any) => v.member_id === userId)?.choice;

    return {
      id: row.id,
      title: row.title,
      category,
      location: row.location,
      targetBudgetEur: Number(row.target_budget_eur ?? 0),
      pledgedEur: fundingMap.get(String(row.id)) ?? 0,
      summary: row.summary,
      proposedBy: row.proposed_by_name ?? 'Alliance Member',
      proposedById: row.proposed_by ?? null,
      status: (row.status as ProposalStatus) || 'Active Vote',
      votesFor: rowVotes.filter((v: any) => v.choice === 'for').length,
      votesAgainst: rowVotes.filter((v: any) => v.choice === 'against').length,
      votesAbstain: rowVotes.filter((v: any) => v.choice === 'abstain').length,
      userVote:
        myVote === 'for' || myVote === 'against' || myVote === 'abstain' ? myVote : null,
      createdAt: row.created_at ? String(row.created_at).slice(0, 10) : '',
      imageUrl: CATEGORY_IMAGE_MAP[category] ?? '/images/football-club-matchball.jpg',
    };
  });
}

export async function createLiveProposal(
  input: {
    title: string;
    category: AssetCategory;
    location: string;
    targetBudgetEur: number;
    summary: string;
    status?: ProposalStatus;
  },
  client: SupabaseClient = getDefaultWebSupabase()
) {
  const { data: auth, error: authErr } = await client.auth.getUser();
  if (authErr || !auth.user) throw new Error('Please sign in to submit a proposal.');

  const { data, error } = await client
    .from('asset_proposals')
    .insert({
      title: input.title,
      category: input.category,
      location: input.location,
      target_budget_eur: input.targetBudgetEur,
      summary: input.summary,
      status: input.status ?? 'Active Vote',
      proposed_by: auth.user.id,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function castLiveVote(
  proposalId: string,
  choice: VoteChoice,
  client: SupabaseClient = getDefaultWebSupabase()
) {
  const { data: auth, error: authErr } = await client.auth.getUser();
  if (authErr || !auth.user) throw new Error('Please sign in to cast a vote.');

  const { data: existing } = await client
    .from('proposal_votes')
    .select('id, choice')
    .eq('proposal_id', proposalId)
    .eq('member_id', auth.user.id)
    .maybeSingle();

  if (existing && existing.choice === choice) {
    const { error } = await client.from('proposal_votes').delete().eq('id', existing.id);
    if (error) throw error;
    return;
  }

  const { error } = await client
    .from('proposal_votes')
    .upsert(
      { proposal_id: proposalId, member_id: auth.user.id, choice },
      { onConflict: 'proposal_id,member_id' }
    );

  if (error) throw error;
}

export async function getProposalVotesSummary(
  proposalId: string,
  client: SupabaseClient = getDefaultWebSupabase()
) {
  const { data: auth } = await client.auth.getUser();
  const { data, error } = await client
    .from('proposal_votes')
    .select('member_id, choice')
    .eq('proposal_id', proposalId);

  if (error) throw error;

  const votes = data ?? [];
  const votesFor = votes.filter((v) => v.choice === 'for').length;
  const votesAgainst = votes.filter((v) => v.choice === 'against').length;
  const votesAbstain = votes.filter((v) => v.choice === 'abstain').length;
  const myVote = auth?.user
    ? ((votes.find((v) => v.member_id === auth.user?.id)?.choice as VoteChoice | undefined) ?? null)
    : null;

  return { votesFor, votesAgainst, votesAbstain, total: votes.length, myVote };
}

export async function fetchMyCapitalPledges(
  client: SupabaseClient = getDefaultWebSupabase()
): Promise<CapitalPledgeRecord[]> {
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return [];

  const { data, error } = await client
    .from('capital_pledges')
    .select('id, proposal_id, amount_eur, status, notes, created_at, asset_proposals(title, category)')
    .eq('member_id', auth.user.id)
    .order('created_at', { ascending: false });

  if (error || !data) return [];

  return data.map((row: any) => ({
    id: row.id,
    proposalId: row.proposal_id,
    proposalTitle: row.asset_proposals?.title ?? 'Asset Proposal',
    proposalCategory: (row.asset_proposals?.category as AssetCategory) ?? 'Football Club',
    amountEur: Number(row.amount_eur ?? 0),
    status: row.status ?? 'Pledged',
    pledgeType: row.status === 'Escrowed' || row.status === 'Committed' ? 'Active Commitment' : 'Non-Binding',
    notes: row.notes ?? null,
    createdAt: row.created_at ? String(row.created_at).slice(0, 10) : '',
  }));
}

export async function submitCapitalPledge(
  input: {
    proposalId: string;
    amountEur: number;
    pledgeType: 'Non-Binding' | 'Active Commitment';
    notes?: string;
  },
  client: SupabaseClient = getDefaultWebSupabase()
): Promise<{ pointsAwarded: number; record: any }> {
  const { data: auth, error: authErr } = await client.auth.getUser();
  if (authErr || !auth.user) throw new Error('Please sign in to submit a capital pledge.');

  const status = input.pledgeType === 'Active Commitment' ? 'Escrowed' : 'Pledged';
  const { data, error } = await client
    .from('capital_pledges')
    .insert({
      member_id: auth.user.id,
      proposal_id: input.proposalId,
      amount_eur: input.amountEur,
      status,
      notes: input.notes?.trim() || `${input.pledgeType} via Member Portal`,
    })
    .select()
    .single();

  if (error) throw error;

  // Award 1 loyalty point per EUR 10 pledged (minimum 10 pts)
  const pointsAwarded = Math.max(10, Math.floor(input.amountEur / 10));
  const { data: profileRow } = await client
    .from('profiles')
    .select('loyalty_points')
    .eq('id', auth.user.id)
    .maybeSingle();

  if (profileRow) {
    const nextPoints = Number(profileRow.loyalty_points ?? 0) + pointsAwarded;
    const nextTier =
      nextPoints >= 15000
        ? 'Founding Partner'
        : nextPoints >= 5000
          ? 'Gold'
          : nextPoints >= 1000
            ? 'Silver'
            : 'Bronze';

    await client
      .from('profiles')
      .update({ loyalty_points: nextPoints, loyalty_tier: nextTier })
      .eq('id', auth.user.id);
  }

  return { pointsAwarded, record: data };
}
