export {
  NEWS_STORAGE_KEY,
  SEED_NEWS_BRIEFS,
  loadNewsBriefs,
  resetNewsBriefs,
  saveNewsBriefs,
} from './newsBriefs';
export type { NewsBrief, NewsCategory } from './newsBriefs';

export {
  CATEGORY_DISPLAY_LABELS,
  CATEGORY_IMAGE_MAP,
  SEED_PLEDGES,
  SEED_PROPOSALS,
  applyMemberVote,
  calculateApprovalPercentage,
  calculateFundingPercentage,
  castLiveVote,
  createLiveProposal,
  fetchLiveProposals,
  fetchMyCapitalPledges,
  getProposalVotesSummary,
  loadProposals,
  matchesCategoryFilter,
  resetProposals,
  saveProposals,
  submitCapitalPledge,
} from './proposals';
export type {
  AssetCategory,
  AssetProposal,
  CapitalPledgeRecord,
  CategoryFilter,
  ProposalStatus,
  VoteChoice,
} from './proposals';

export {
  CITY_WEATHER_CATALOG,
  FOLLOWED_TEAMS_STORAGE_KEY,
  SEED_TEAMS,
  SEED_TEAM_NEWS,
  loadFollowedTeams,
  resetFollowedTeams,
  saveFollowedTeams,
  toggleTeamFollow,
} from './clubWeatherFeed';
export type { CityWeatherSnapshot, ClubFollowItem, TeamNewsItem } from './clubWeatherFeed';

export {
  BUSINESS_NEWSLETTERS,
  CHAT_STORAGE_KEY,
  CONFERENCES_STORAGE_KEY,
  NEWSLETTER_SUBS_STORAGE_KEY,
  SEED_CHAT_MESSAGES,
  SEED_CONFERENCES,
  loadChatMessages,
  loadConferences,
  resetCommunityHub,
  saveChatMessages,
  saveConferences,
} from './communityHub';
export type {
  BusinessNewsletter,
  ChatChannelId,
  ChatMessage,
  LiveConferenceRoom,
} from './communityHub';

export { getSupabaseEnvConfig, supabaseInsert, supabaseSelect } from './supabaseBridge';
export type { SupabaseEnvConfig, SupabaseRestResponse } from './supabaseBridge';

export {
  createMemberContribution,
  fetchAcquisitionFunding,
  fetchAllianceDashboard,
  fetchMemberContributionLedger,
  fetchMemberProfile,
  updateMemberProfile,
} from './services/alliance-service';
export type { MemberTier } from './services/alliance-service';

export {
  CLUB_TIER_CONFIG,
  createDemoMemberProfile,
  getTierProgress,
  maskIdentityNumber,
  normalizeKycStatus,
  normalizeLoyaltyTier,
} from './memberProfile';
export type { ClubLoyaltyTier, MemberKycStatus, MemberProfile, TierMeta } from './memberProfile';
