import { createClient } from './supabase/client';
const supabase = createClient();

export type AssetCategory =
  | 'Football Club'
  | 'Training Facility'
  | 'Hospitality Venue'
  | 'Football Technology';

export type ProposalStatus = 'Active Vote' | 'Due Diligence' | 'Approved';

export type VoteChoice = 'for' | 'against';

export interface AssetProposal {
  id: string;
  title: string;
  category: AssetCategory;
  location: string;
  targetBudgetEur: number;
  summary: string;
  proposedBy: string;
  status: ProposalStatus;
  votesFor: number;
  votesAgainst: number;
  userVote?: VoteChoice | null;
  createdAt: string;
  imageUrl: string;
}

export interface KeyValueStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}


export const CATEGORY_IMAGE_MAP: Record<AssetCategory, string> = {
  'Football Club': '/images/news-club.svg',
  'Training Facility': '/images/news-academy.svg',
  'Hospitality Venue': '/images/news-hospitality.svg',
  'Football Technology': '/images/alliance-hero.svg',
};

export const SEED_PROPOSALS: AssetProposal[] = [
  {
    id: 'PROP-201',
    title: 'Majority Stake in Portuguese Liga 3 Community Club',
    category: 'Football Club',
    location: 'Lisbon District, Portugal',
    targetBudgetEur: 1850000,
    summary:
      'Acquire a 65% controlling equity stake via regulated SPV, retaining existing academy pathways and matchday stadium concession rights.',
    proposedBy: 'George Royal',
    status: 'Active Vote',
    votesFor: 142,
    votesAgainst: 19,
    userVote: null,
    createdAt: '2026-11-24',
    imageUrl: '/images/news-club.svg',
  },
  {
    id: 'PROP-202',
    title: 'West African High-Performance Youth & Scouting Complex',
    category: 'Training Facility',
    location: 'Accra, Ghana',
    targetBudgetEur: 920000,
    summary:
      'Develop two FIFA-standard artificial turf pitches, sports science lab, and residential dormitories for U17-U21 talent.',
    proposedBy: 'Kofi Mensah',
    status: 'Active Vote',
    votesFor: 118,
    votesAgainst: 12,
    userVote: null,
    createdAt: '2026-11-23',
    imageUrl: '/images/news-academy.svg',
  },
  {
    id: 'PROP-203',
    title: 'Matchday VIP Hospitality & Fan Experience Lounge Network',
    category: 'Hospitality Venue',
    location: 'Porto & Lisbon, Portugal',
    targetBudgetEur: 480000,
    summary:
      'Build revenue-sharing matchday hospitality suites with member ticket allocations and corporate sponsorship packages.',
    proposedBy: 'Mariam Diallo',
    status: 'Due Diligence',
    votesFor: 94,
    votesAgainst: 21,
    userVote: null,
    createdAt: '2026-11-21',
    imageUrl: '/images/news-hospitality.svg',
  },
  {
    id: 'PROP-204',
    title: 'AI Optical Match Tracking & Biometric Telemetry Platform',
    category: 'Football Technology',
    location: 'Remote / European Partner Clubs',
    targetBudgetEur: 310000,
    summary:
      'Deploy automated multi-camera tactical analytics and injury-prevention telemetry across all Alliance partner clubs.',
    proposedBy: 'David Okafor',
    status: 'Approved',
    votesFor: 176,
    votesAgainst: 8,
    userVote: 'for',
    createdAt: '2026-11-18',
    imageUrl: '/images/alliance-hero.svg',
  },
];

export function calculateApprovalPercentage(votesFor: number, votesAgainst: number): number {
  const total = votesFor + votesAgainst;
  if (total <= 0) return 0;
  return Math.round((votesFor / total) * 100);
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

    if (item.userVote === 'for') votesFor = Math.max(0, votesFor - 1);
    if (item.userVote === 'against') votesAgainst = Math.max(0, votesAgainst - 1);

    if (item.userVote === choice) {
      return { ...item, votesFor, votesAgainst, userVote: null };
    }

    if (choice === 'for') votesFor += 1;
    if (choice === 'against') votesAgainst += 1;

    return { ...item, votesFor, votesAgainst, userVote: choice };
  });
}

export function loadProposals(storage?: KeyValueStorageAdapter): AssetProposal[] {
  if (!storage) return SEED_PROPOSALS;
  try {
    return SEED_PROPOSALS;
  } catch {
    return SEED_PROPOSALS;
  }
}

export function saveProposals(proposals: AssetProposal[], storage?: KeyValueStorageAdapter): void {
  if (!storage) return;
  try {
    return SEED_PROPOSALS;
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProposals(storage?: KeyValueStorageAdapter): AssetProposal[] {
  if (storage) {
    try {
    return SEED_PROPOSALS;
  } catch {
      // Ignore storage errors
    }
  }
  return SEED_PROPOSALS;
}

// --- Live Supabase Functions (asset_proposals + proposal_votes) ---

export async function fetchLiveProposals(): Promise<AssetProposal[]> {
  const [{ data: proposals, error: pErr }, { data: votes, error: vErr }, { data: auth }] =
    await Promise.all([
      supabase.from('asset_proposals').select('*').order('created_at', { ascending: false }),
      supabase.from('proposal_votes').select('proposal_id, member_id, choice'),
      supabase.auth.getUser(),
    ]);

  if (pErr) throw pErr;
  if (vErr) throw vErr;

  if (!proposals || proposals.length === 0) {
    return SEED_PROPOSALS;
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
      summary: row.summary,
      proposedBy: row.proposed_by ?? 'Alliance Member',
      status: (row.status as ProposalStatus) || 'Active Vote',
      votesFor: rowVotes.filter((v: any) => v.choice === 'for').length,
      votesAgainst: rowVotes.filter((v: any) => v.choice === 'against').length,
      userVote: myVote === 'for' || myVote === 'against' ? myVote : null,
      createdAt: row.created_at ? String(row.created_at).slice(0, 10) : '',
      imageUrl: CATEGORY_IMAGE_MAP[category] ?? '/images/news-club.svg',
    };
  });
}

export async function createLiveProposal(input: {
  title: string;
  category: AssetCategory;
  location: string;
  targetBudgetEur: number;
  summary: string;
  status?: ProposalStatus;
}) {
  const { data: auth, error: authErr } = await supabase.auth.getUser();
  if (authErr || !auth.user) throw new Error('Please sign in to submit a proposal.');

  const { data, error } = await supabase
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

export async function castLiveVote(proposalId: string, choice: VoteChoice) {
  const { data: auth, error: authErr } = await supabase.auth.getUser();
  if (authErr || !auth.user) throw new Error('Please sign in to cast a vote.');

  const { data: existing } = await supabase
    .from('proposal_votes')
    .select('id, choice')
    .eq('proposal_id', proposalId)
    .eq('member_id', auth.user.id)
    .maybeSingle();

  if (existing && existing.choice === choice) {
    const { error } = await supabase.from('proposal_votes').delete().eq('id', existing.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase
    .from('proposal_votes')
    .upsert(
      { proposal_id: proposalId, member_id: auth.user.id, choice },
      { onConflict: 'proposal_id,member_id' }
    );

  if (error) throw error;
}

export async function getProposalVotesSummary(proposalId: string) {
  const { data: auth } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('proposal_votes')
    .select('member_id, choice')
    .eq('proposal_id', proposalId);

  if (error) throw error;

  const votes = data ?? [];
  const votesFor = votes.filter((v) => v.choice === 'for').length;
  const votesAgainst = votes.filter((v) => v.choice === 'against').length;
  const myVote = auth?.user
    ? (votes.find((v) => v.member_id === auth.user.id)?.choice as VoteChoice | undefined) ?? null
    : null;

  return { votesFor, votesAgainst, total: votes.length, myVote };
}

