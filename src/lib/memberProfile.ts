export type ClubLoyaltyTier = 'Bronze' | 'Silver' | 'Gold' | 'Founding Partner';

export type MemberKycStatus = 'Pending' | 'Under Review' | 'Verified';

export interface MemberProfile {
  id: string;
  full_name: string;
  email: string;
  city: string | null;
  country: string | null;
  loyalty_points: number;
  loyalty_tier: ClubLoyaltyTier;
  kyc_status: MemberKycStatus;
  referral_code: string | null;
  created_at?: string;
}

export interface TierMeta {
  tier: ClubLoyaltyTier;
  minPoints: number;
  nextTier: ClubLoyaltyTier | null;
  nextThreshold: number | null;
  badgeColor: string;
  perksSummary: string;
}

export const CLUB_TIER_CONFIG: Record<ClubLoyaltyTier, TierMeta> = {
  Bronze: {
    tier: 'Bronze',
    minPoints: 0,
    nextTier: 'Silver',
    nextThreshold: 1000,
    badgeColor: '#cd7f32',
    perksSummary: 'Alliance briefing access, governance voting, and referral rewards.',
  },
  Silver: {
    tier: 'Silver',
    minPoints: 1000,
    nextTier: 'Gold',
    nextThreshold: 5000,
    badgeColor: '#cbd5e1',
    perksSummary: 'Priority due-diligence packs and quarterly executive roundtables.',
  },
  Gold: {
    tier: 'Gold',
    minPoints: 5000,
    nextTier: 'Founding Partner',
    nextThreshold: 15000,
    badgeColor: '#fbbf24',
    perksSummary: 'VIP summit passes, hospitality access, and club inspection invitations.',
  },
  'Founding Partner': {
    tier: 'Founding Partner',
    minPoints: 15000,
    nextTier: null,
    nextThreshold: null,
    badgeColor: '#34d399',
    perksSummary: 'Executive syndicate delegation, direct board briefings, and lifetime status.',
  },
};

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
    kyc_status: 'Pending',
    referral_code: 'LA-9F4A2C10',
    ...overrides,
  };
}
