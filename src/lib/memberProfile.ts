import type { SupabaseClient } from '@supabase/supabase-js';

export type ClubLoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Founding Partner';

export type MemberKycStatus = 'Pending' | 'Under Review' | 'Verified';

export interface MemberProfile {
  id: string;
  full_name: string;
  email: string;
  phone_number?: string | null;
  city: string | null;
  country: string | null;
  loyalty_points: number;
  loyalty_tier: ClubLoyaltyTier;
  membership_tier: ClubLoyaltyTier;
  kyc_status: MemberKycStatus;
  kyc_document_type?: string | null;
  kyc_document_country?: string | null;
  kyc_document_last4?: string | null;
  kyc_submitted_at?: string | null;
  referral_code: string | null;
  onboarding_completed?: boolean;
  created_at?: string;
}

export interface TierMeta {
  tier: ClubLoyaltyTier;
  minPoints: number;
  nextTier: ClubLoyaltyTier | null;
  nextThreshold: number | null;
  badgeColor: string;
  perksSummary: string;
  baseVotingWeight: number;
  commitmentGuide: string;
}

export const CLUB_TIER_CONFIG: Record<ClubLoyaltyTier, TierMeta> = {
  Bronze: {
    tier: 'Bronze',
    minPoints: 0,
    nextTier: 'Silver',
    nextThreshold: 1000,
    badgeColor: '#cd7f32',
    perksSummary: 'Alliance briefing access, governance voting, and referral rewards.',
    baseVotingWeight: 1,
    commitmentGuide: 'Build your Alliance participation history.',
  },
  Silver: {
    tier: 'Silver',
    minPoints: 1000,
    nextTier: 'Gold',
    nextThreshold: 5000,
    badgeColor: '#cbd5e1',
    perksSummary: 'Priority due-diligence packs and quarterly executive roundtables.',
    baseVotingWeight: 2,
    commitmentGuide: 'Unlock priority access through consistent participation.',
  },
  Gold: {
    tier: 'Gold',
    minPoints: 5000,
    nextTier: 'Founding Partner',
    nextThreshold: 15000,
    badgeColor: '#fbbf24',
    perksSummary: 'VIP summit passes, hospitality access, and club inspection invitations.',
    baseVotingWeight: 3,
    commitmentGuide: 'Access expanded member experiences and briefings.',
  },
  'Founding Partner': {
    tier: 'Founding Partner',
    minPoints: 15000,
    nextTier: null,
    nextThreshold: null,
    badgeColor: '#34d399',
    perksSummary: 'Executive syndicate delegation, direct board briefings, and lifetime status.',
    baseVotingWeight: 4,
    commitmentGuide: 'Founding tier for long-term Alliance stewards.',
  },
};

export const CLUB_TIERS = Object.keys(CLUB_TIER_CONFIG) as ClubLoyaltyTier[];

export interface MemberPortfolioSummary {
  totalCapitalCommittedEur: number;
  activePledgesCount: number;
  completedContributionsEur: number;
  votesCastCount: number;
  votingPower: number;
  votingPowerBreakdown: { tierWeight: number; capitalBonus: number; kycMultiplier: number };
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Use at least one uppercase letter, one lowercase letter, and one number.';
  }
  return null;
}

export function validateSignupInput(input: { fullName: string; email: string; city: string; country: string; password: string; confirmPassword: string }): string | null {
  if (input.fullName.trim().length < 2) return 'Enter your full name.';
  if (!isValidEmail(input.email)) return 'Enter a valid email address.';
  if (!input.city.trim() || !input.country.trim()) return 'Enter your city and country.';
  return validatePasswordStrength(input.password) ?? (input.password !== input.confirmPassword ? 'Passwords do not match.' : null);
}

export function validateOnboardingInput(input: { fullName: string; country: string; phoneNumber: string; membershipTier: ClubLoyaltyTier }): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.fullName.trim().length < 2) errors.fullName = 'Enter your full name.';
  if (!input.country.trim()) errors.country = 'Select your country.';
  if (!input.phoneNumber.trim()) errors.phoneNumber = 'Enter a phone number.';
  if (!CLUB_TIERS.includes(input.membershipTier)) errors.membershipTier = 'Select a membership tier.';
  return errors;
}

export function validateKycInput(input: { legalName: string; documentType: string; documentCountry: string; documentNumber: string; phoneNumber: string }): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.legalName.trim().length < 2) errors.legalName = 'Enter your legal name.';
  if (!input.documentType.trim()) errors.documentType = 'Select a document type.';
  if (!input.documentCountry.trim()) errors.documentCountry = 'Select the issuing country.';
  if (input.documentNumber.trim().length < 5) errors.documentNumber = 'Enter a valid document number.';
  if (!input.phoneNumber.trim()) errors.phoneNumber = 'Enter a phone number.';
  return errors;
}

export function extractDocumentLast4(value: string): string {
  return value.replace(/\s/g, '').slice(-4);
}

export async function fetchOrCreateMemberProfile(client: SupabaseClient, user: { id: string; email?: string; user_metadata?: Record<string, unknown> }): Promise<MemberProfile> {
  const { data: existing, error } = await client.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error) throw error;
  if (existing) return normalizeMemberProfile(existing);
  const metadata = user.user_metadata ?? {};
  const name = String(metadata.full_name ?? user.email?.split('@')[0] ?? 'Alliance Member');
  const { data, error: insertError } = await client.from('profiles').insert({
    id: user.id, full_name: name, email: user.email ?? `${user.id}@member.legendaryalliance.local`,
    city: metadata.city ?? null, country: metadata.country ?? null,
  }).select().single();
  if (insertError) throw insertError;
  return normalizeMemberProfile(data);
}

function normalizeMemberProfile(row: any): MemberProfile {
  return {
    ...row,
    loyalty_points: Number(row.loyalty_points ?? 0),
    loyalty_tier: normalizeLoyaltyTier(row.loyalty_tier),
    membership_tier: normalizeLoyaltyTier(row.membership_tier ?? row.loyalty_tier),
    kyc_status: normalizeKycStatus(row.kyc_status),
    referral_code: row.referral_code ?? null,
  };
}

export async function fetchMemberPortfolio(client: SupabaseClient | null, profile: MemberProfile, live: boolean): Promise<MemberPortfolioSummary> {
  const tierWeight = CLUB_TIER_CONFIG[profile.membership_tier].baseVotingWeight;
  const empty: MemberPortfolioSummary = { totalCapitalCommittedEur: 0, activePledgesCount: 0, completedContributionsEur: 0, votesCastCount: 0, votingPower: tierWeight, votingPowerBreakdown: { tierWeight, capitalBonus: 0, kycMultiplier: 1 } };
  if (!client || !live) return empty;
  const [pledges, votes] = await Promise.all([
    client.from('capital_pledges').select('amount_eur,status').eq('member_id', profile.id),
    client.from('proposal_votes').select('id', { count: 'exact', head: true }).eq('member_id', profile.id),
  ]);
  if (pledges.error) throw pledges.error;
  if (votes.error) throw votes.error;
  const rows = pledges.data ?? [];
  const committed = rows.filter((p: any) => ['Pledged','Escrowed','Committed'].includes(p.status));
  const capital = committed.reduce((sum: number, p: any) => sum + Number(p.amount_eur ?? 0), 0);
  const capitalBonus = Math.floor(capital / 10000);
  const kycMultiplier = profile.kyc_status === 'Verified' ? 1.25 : 1;
  return { totalCapitalCommittedEur: capital, activePledgesCount: committed.length, completedContributionsEur: capital, votesCastCount: votes.count ?? 0, votingPower: Math.round((tierWeight + capitalBonus) * kycMultiplier), votingPowerBreakdown: { tierWeight, capitalBonus, kycMultiplier } };
}

export function normalizeLoyaltyTier(raw?: string | null): ClubLoyaltyTier {
  if (raw === 'Silver' || raw === 'Gold' || raw === 'Founding Partner') return raw;
  return 'Bronze';
}

export function normalizeKycStatus(raw?: string | null): MemberKycStatus {
  if (raw === 'Under Review' || raw === 'Verified') return raw;
  return 'Pending';
}

export function getTierProgress(points: number, tier: ClubLoyaltyTier): {
  percent: number;
  pointsToNext: number;
  nextTier: ClubLoyaltyTier | null;
} {
  const meta = CLUB_TIER_CONFIG[tier];
  if (!meta.nextTier || meta.nextThreshold === null) {
    return { percent: 100, pointsToNext: 0, nextTier: null };
  }
  const span = Math.max(1, meta.nextThreshold - meta.minPoints);
  const progress = Math.max(0, points - meta.minPoints);
  const percent = Math.min(100, Math.round((progress / span) * 100));
  const pointsToNext = Math.max(0, meta.nextThreshold - points);
  return { percent, pointsToNext, nextTier: meta.nextTier };
}

export function maskIdentityNumber(rawValue: string): string {
  const cleaned = rawValue.trim();
  if (cleaned.length <= 4) {
    return cleaned ? `****-${cleaned}` : '****';
  }
  return `****-${cleaned.slice(-4)}`;
}

export function createDemoMemberProfile(overrides?: Partial<MemberProfile>): MemberProfile {
  return {
    id: 'demo-member',
    full_name: 'George Royal',
    email: 'member@legendaryalliance.club',
    city: 'Lisbon',
    country: 'Portugal',
    loyalty_points: 1250,
    loyalty_tier: 'Silver',
    membership_tier: 'Silver',
    kyc_status: 'Pending',
    referral_code: 'LA-9F4A2C10',
    ...overrides,
  };
}
