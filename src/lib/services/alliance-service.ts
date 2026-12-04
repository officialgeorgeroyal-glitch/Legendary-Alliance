import type { SupabaseClient } from '@supabase/supabase-js';

export type MemberTier = 'Bronze' | 'Silver' | 'Gold' | 'Founding Partner';

export async function fetchMemberProfile(client: SupabaseClient) {
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Please sign in to view your member profile.');
  const { data, error } = await client.from('profiles').select('*').eq('id', user.id).single();
  if (error) throw error;
  return data;
}

export async function updateMemberProfile(
  client: SupabaseClient,
  patch: { full_name?: string; phone_number?: string; city?: string; country?: string; onboarding_completed?: boolean }
) {
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Please sign in to update your member profile.');
  const { data, error } = await client.from('profiles').update(patch).eq('id', user.id).select().single();
  if (error) throw error;
  return data;
}

export async function fetchMemberContributionLedger(client: SupabaseClient) {
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Please sign in to view contributions.');
  const { data, error } = await client.from('capital_pledges')
    .select('id, proposal_id, amount_eur, status, notes, created_at, asset_proposals(title,category)')
    .eq('member_id', user.id).order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createMemberContribution(
  client: SupabaseClient,
  input: { proposalId: string; amountEur: number; notes?: string }
) {
  if (!Number.isFinite(input.amountEur) || input.amountEur <= 0) throw new Error('Contribution must be greater than zero.');
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Please sign in to contribute.');
  const { data, error } = await client.from('capital_pledges').insert({
    member_id: user.id, proposal_id: input.proposalId, amount_eur: input.amountEur,
    status: 'Pledged', notes: input.notes?.trim() || null,
  }).select().single();
  if (error) throw error;
  return data;
}

export async function fetchAcquisitionFunding(client: SupabaseClient) {
  const { data, error } = await client.rpc('get_proposal_funding_totals');
  if (error) throw error;
  return data ?? [];
}

export async function fetchAllianceDashboard(client: SupabaseClient) {
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Sign in to view the Alliance dashboard.');

  const [profile, proposals, totals, ledger] = await Promise.all([
    client.from('profiles').select('id,full_name,membership_tier,loyalty_tier,loyalty_points,kyc_status').eq('id', user.id).single(),
    client.from('asset_proposals').select('id,title,category,location,target_budget_eur,status,created_at').order('created_at', { ascending: false }),
    client.rpc('get_proposal_funding_totals'),
    client.from('capital_pledges').select('amount_eur,created_at,status,asset_proposals(title)').eq('member_id', user.id).order('created_at', { ascending: false }),
  ]);
  if (profile.error) throw profile.error;
  if (proposals.error) throw proposals.error;
  if (totals.error) throw totals.error;
  if (ledger.error) throw ledger.error;

  const pledged = (ledger.data ?? []).filter((row: any) => ['Pledged','Escrowed','Committed'].includes(row.status));
  return {
    profile: profile.data,
    totalPooledEur: (totals.data ?? []).reduce((sum: number, row: any) => sum + Number(row.total_pledged_eur ?? 0), 0),
    memberContributionEur: pledged.reduce((sum: number, row: any) => sum + Number(row.amount_eur ?? 0), 0),
    activeCampaigns: (proposals.data ?? []).filter((row: any) => row.status === 'Active Vote'),
    recentActivity: [
      ...(ledger.data ?? []).slice(0, 5).map((row: any) => ({ id: row.created_at, text: `Your ${row.status.toLowerCase()} contribution to ${row.asset_proposals?.title ?? 'an acquisition'}`, created_at: row.created_at })),
      ...(proposals.data ?? []).slice(0, 5).map((row: any) => ({ id: row.id, text: `Campaign updated: ${row.title}`, created_at: row.created_at })),
    ].sort((a: any, b: any) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 6),
  };
}
