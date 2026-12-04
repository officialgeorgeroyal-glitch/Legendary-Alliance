import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ImageSourcePropType,
} from 'react-native';
import {
  AssetCategory,
  AssetProposal,
  CATEGORY_DISPLAY_LABELS,
  CATEGORY_IMAGE_ALT,
  CATEGORY_IMAGE_MAP,
  CapitalPledgeRecord,
  CategoryFilter,
  ProposalStatus,
  SEED_PLEDGES,
  SEED_PROPOSALS,
  VoteChoice,
  applyMemberVote,
  calculateApprovalPercentage,
  calculateFundingPercentage,
  castLiveVote,
  createLiveProposal,
  fetchLiveProposals,
  fetchMyCapitalPledges,
  matchesCategoryFilter,
  submitCapitalPledge,
} from '../../src/lib/proposals';
import { mobileSupabase } from '../lib/supabase';

const CATEGORY_FILTERS: CategoryFilter[] = [
  'All',
  'Football Club',
  'Training Facility',
  'Hospitality',
  'Football Tech',
];

const STATUS_FILTERS: Array<'All' | 'Active Vote' | 'Due Diligence'> = [
  'All',
  'Active Vote',
  'Due Diligence',
];

const PROPOSAL_CATEGORIES: AssetCategory[] = [
  'Football Club',
  'Training Facility',
  'Hospitality Venue',
  'Football Technology',
];

const CATEGORY_ART: Record<AssetCategory, ImageSourcePropType> = {
  'Football Club': require('../assets/football-club-matchball.jpg'),
  'Training Facility': require('../assets/youth-training-academy.jpg'),
  'Hospitality Venue': require('../assets/stadium-hospitality-suite.jpg'),
  'Football Technology': require('../assets/football-technology-analysis.jpg'),
};

interface ProposalsHubProps {
  isSignedIn: boolean;
}

export default function ProposalsHub({ isSignedIn }: ProposalsHubProps) {
  const [proposals, setProposals] = useState<AssetProposal[]>(SEED_PROPOSALS);
  const [pledges, setPledges] = useState<CapitalPledgeRecord[]>(SEED_PLEDGES);
  const [loadingProposals, setLoadingProposals] = useState(Boolean(mobileSupabase));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active Vote' | 'Due Diligence'>('All');
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Create proposal state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<AssetCategory>('Football Club');
  const [newLocation, setNewLocation] = useState('');
  const [newBudgetEur, setNewBudgetEur] = useState('1250000');
  const [newStatus, setNewStatus] = useState<ProposalStatus>('Active Vote');
  const [newSummary, setNewSummary] = useState('');
  const [submittingProposal, setSubmittingProposal] = useState(false);

  // Pledge state
  const [pledgeAmount, setPledgeAmount] = useState('5000');
  const [pledgeType, setPledgeType] = useState<'Non-Binding' | 'Active Commitment'>('Non-Binding');
  const [pledgeNotes, setPledgeNotes] = useState('');
  const [submittingPledge, setSubmittingPledge] = useState(false);

  const loadLiveFeed = () => {
    if (!mobileSupabase) {
      setLoadingProposals(false);
      return;
    }

    setLoadingProposals(true);
    setLoadError(null);
    Promise.all([
      fetchLiveProposals(mobileSupabase),
      isSignedIn ? fetchMyCapitalPledges(mobileSupabase) : Promise.resolve(SEED_PLEDGES),
    ])
      .then(([liveProposals, myPledges]) => {
        setProposals(liveProposals);
        if (isSignedIn) setPledges(myPledges);
      })
      .catch((err: any) => {
        setLoadError(err?.message || 'Offline mode: showing cached Alliance proposals.');
      })
      .finally(() => {
        setLoadingProposals(false);
      });
  };

  useEffect(() => {
    loadLiveFeed();
  }, [isSignedIn]);

  const filteredProposals = useMemo(
    () =>
      proposals.filter(
        (p) =>
          matchesCategoryFilter(p.category, categoryFilter) &&
          (statusFilter === 'All' ? true : p.status === statusFilter)
      ),
    [proposals, categoryFilter, statusFilter]
  );

  const selectedProposal = useMemo(
    () => proposals.find((p) => p.id === selectedProposalId) ?? null,
    [proposals, selectedProposalId]
  );

  const votedProposals = useMemo(
    () => proposals.filter((p) => p.userVote !== null && p.userVote !== undefined),
    [proposals]
  );

  const handleVote = async (proposalId: string, choice: VoteChoice) => {
    setBanner(null);
    setProposals((prev) => applyMemberVote(prev, proposalId, choice));

    if (!mobileSupabase || !isSignedIn) {
      setBanner({ type: 'success', text: 'Vote recorded in preview mode.' });
      return;
    }

    try {
      await castLiveVote(proposalId, choice, mobileSupabase);
      setProposals(await fetchLiveProposals(mobileSupabase));
      setBanner({ type: 'success', text: 'Governance vote synced to Supabase.' });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Unable to sync vote.' });
    }
  };

  const handleCreateProposal = async () => {
    setBanner(null);
    const budget = Number(newBudgetEur);
    if (newTitle.trim().length < 5) {
      setBanner({ type: 'error', text: 'Proposal title must be at least 5 characters.' });
      return;
    }
    if (!newLocation.trim() || !Number.isFinite(budget) || budget < 1000) {
      setBanner({ type: 'error', text: 'Enter location and a budget of at least EUR 1,000.' });
      return;
    }
    if (newSummary.trim().length < 15) {
      setBanner({ type: 'error', text: 'Summary must be at least 15 characters.' });
      return;
    }

    setSubmittingProposal(true);
    try {
      let createdId = `PROP-${Date.now().toString().slice(-4)}`;
      if (mobileSupabase && isSignedIn) {
        const created = await createLiveProposal(
          {
            title: newTitle.trim(),
            category: newCategory,
            location: newLocation.trim(),
            targetBudgetEur: budget,
            summary: newSummary.trim(),
            status: newStatus,
          },
          mobileSupabase
        );
        if (created?.id) createdId = created.id;
      }

      const nextProposal: AssetProposal = {
        id: createdId,
        title: newTitle.trim(),
        category: newCategory,
        location: newLocation.trim(),
        targetBudgetEur: budget,
        pledgedEur: 0,
        summary: newSummary.trim(),
        proposedBy: isSignedIn ? 'You (Verified Member)' : 'Mobile Preview Member',
        status: newStatus,
        votesFor: 0,
        votesAgainst: 0,
        votesAbstain: 0,
        userVote: null,
        createdAt: new Date().toISOString().slice(0, 10),
        imageUrl: CATEGORY_IMAGE_MAP[newCategory],
      };

      setProposals((prev) => [nextProposal, ...prev]);
      setNewTitle('');
      setNewLocation('');
      setNewSummary('');
      setShowCreateForm(false);
      setBanner({ type: 'success', text: 'Acquisition proposal published.' });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to publish proposal.' });
    } finally {
      setSubmittingProposal(false);
    }
  };

  const handleSubmitPledge = async () => {
    if (!selectedProposal) return;
    setBanner(null);
    const amount = Number(pledgeAmount);
    if (!Number.isFinite(amount) || amount < 100) {
      setBanner({ type: 'error', text: 'Minimum capital pledge is EUR 100.' });
      return;
    }

    setSubmittingPledge(true);
    try {
      let pointsAwarded = Math.max(10, Math.floor(amount / 10));
      let pledgeId = `PLG-${Date.now().toString().slice(-4)}`;

      if (mobileSupabase && isSignedIn) {
        const res = await submitCapitalPledge(
          {
            proposalId: selectedProposal.id,
            amountEur: amount,
            pledgeType,
            notes: pledgeNotes,
          },
          mobileSupabase
        );
        pointsAwarded = res.pointsAwarded;
        if (res.record?.id) pledgeId = res.record.id;
      }

      const newPledge: CapitalPledgeRecord = {
        id: pledgeId,
        proposalId: selectedProposal.id,
        proposalTitle: selectedProposal.title,
        proposalCategory: selectedProposal.category,
        amountEur: amount,
        status: pledgeType === 'Active Commitment' ? 'Escrowed' : 'Pledged',
        pledgeType,
        notes: pledgeNotes.trim() || null,
        createdAt: new Date().toISOString().slice(0, 10),
      };

      setPledges((prev) => [newPledge, ...prev]);
      setProposals((prev) =>
        prev.map((p) =>
          p.id === selectedProposal.id ? { ...p, pledgedEur: p.pledgedEur + amount } : p
        )
      );
      setPledgeNotes('');
      setBanner({
        type: 'success',
        text: `Sandbox contribution of EUR ${amount.toLocaleString()} recorded (+${pointsAwarded} loyalty points). No payment was processed.`,
      });
      if (mobileSupabase && isSignedIn) loadLiveFeed();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Unable to submit pledge.' });
    } finally {
      setSubmittingPledge(false);
    }
  };

  return (
    <View>
      {banner ? (
        <Text style={banner.type === 'success' ? styles.successText : styles.errorText}>
          {banner.text}
        </Text>
      ) : null}

      {/* Top Action Bar */}
      <View style={styles.topRow}>
        <Text style={styles.sectionHeading}>Acquisition Feed ({filteredProposals.length})</Text>
        <TouchableOpacity
          onPress={() => setShowCreateForm((prev) => !prev)}
          style={styles.newProposalBtn}
        >
          <Text style={styles.newProposalBtnText}>
            {showCreateForm ? 'Close Form' : '+ New Proposal'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Create Proposal Form */}
      {showCreateForm && (
        <View style={styles.card}>
          <Text style={styles.badge}>SUBMIT ACQUISITION PROPOSAL</Text>
          <TextInput
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder="Proposal Title"
            placeholderTextColor="#6b7280"
            style={styles.input}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            {PROPOSAL_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                onPress={() => setNewCategory(cat)}
                style={[styles.chip, newCategory === cat && styles.chipActive]}
              >
                <Text style={[styles.chipText, newCategory === cat && styles.chipTextActive]}>
                  {CATEGORY_DISPLAY_LABELS[cat]}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={styles.twoCol}>
            <TextInput
              value={newLocation}
              onChangeText={setNewLocation}
              placeholder="Location (e.g. Lisbon)"
              placeholderTextColor="#6b7280"
              style={[styles.input, styles.halfInput]}
            />
            <TextInput
              value={newBudgetEur}
              onChangeText={setNewBudgetEur}
              placeholder="Budget (EUR)"
              placeholderTextColor="#6b7280"
              keyboardType="numeric"
              style={[styles.input, styles.halfInput]}
            />
          </View>
          <View style={styles.twoCol}>
            {(['Active Vote', 'Due Diligence'] as ProposalStatus[]).map((st) => (
              <TouchableOpacity
                key={st}
                onPress={() => setNewStatus(st)}
                style={[styles.chip, styles.halfInput, newStatus === st && styles.chipActive]}
              >
                <Text style={[styles.chipText, newStatus === st && styles.chipTextActive]}>
                  {st}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={newSummary}
            onChangeText={setNewSummary}
            placeholder="Executive summary & deal thesis"
            placeholderTextColor="#6b7280"
            multiline
            style={[styles.input, styles.textArea]}
          />
          <TouchableOpacity
            disabled={submittingProposal}
            onPress={handleCreateProposal}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>
              {submittingProposal ? 'Publishing...' : 'Publish Proposal'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Category & Status Filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
        {CATEGORY_FILTERS.map((cat) => (
          <TouchableOpacity
            key={cat}
            onPress={() => setCategoryFilter(cat)}
            style={[styles.chip, categoryFilter === cat && styles.chipActive]}
          >
            <Text style={[styles.chipText, categoryFilter === cat && styles.chipTextActive]}>
              {cat}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.statusFilterRow}>
        {STATUS_FILTERS.map((st) => (
          <TouchableOpacity
            key={st}
            onPress={() => setStatusFilter(st)}
            style={[styles.statusChip, statusFilter === st && styles.statusChipActive]}
          >
            <Text style={[styles.statusChipText, statusFilter === st && styles.statusChipTextActive]}>
              {st}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loadError ? (
        <View style={styles.card}>
          <Text style={styles.errorText}>{loadError}</Text>
          <TouchableOpacity onPress={loadLiveFeed} style={styles.inspectBtn}>
            <Text style={styles.inspectBtnText}>Retry Connection</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Proposals Feed / Skeletons / Empty State */}
      {loadingProposals ? (
        [1, 2].map((idx) => (
          <View key={idx} style={styles.card}>
            <Text style={styles.badge}>LOADING PROPOSAL...</Text>
            <Text style={styles.meta}>Fetching live Alliance governance data</Text>
          </View>
        ))
      ) : filteredProposals.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No matching proposals</Text>
          <Text style={styles.meta}>
            Reset category or status filters to view all opportunities.
          </Text>
          <TouchableOpacity
            onPress={() => {
              setCategoryFilter('All');
              setStatusFilter('All');
            }}
            style={styles.inspectBtn}
          >
            <Text style={styles.inspectBtnText}>Reset Filters</Text>
          </TouchableOpacity>
        </View>
      ) : (
        filteredProposals.map((item) => {
        const approval = calculateApprovalPercentage(item.votesFor, item.votesAgainst);
        const fundingPct = calculateFundingPercentage(item.pledgedEur, item.targetBudgetEur);
        return (
          <View key={item.id} style={styles.card}>
            <Image source={CATEGORY_ART[item.category]} style={styles.proposalImage} resizeMode="cover" accessibilityLabel={CATEGORY_IMAGE_ALT[item.category]} />
            <View style={styles.rowBetween}>
              <Text style={styles.badge}>{CATEGORY_DISPLAY_LABELS[item.category]}</Text>
              <Text style={styles.statusBadge}>{item.status}</Text>
            </View>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardBody}>{item.summary}</Text>
            <Text style={styles.meta}>
              {item.location} · Target EUR {item.targetBudgetEur.toLocaleString()}
            </Text>

            {/* Funding Progress Bar */}
            <View style={styles.progressWrap}>
              <View style={styles.rowBetween}>
                <Text style={styles.meta}>
                  Pledged: EUR {item.pledgedEur.toLocaleString()}
                </Text>
                <Text style={styles.goldMeta}>{fundingPct}% Funded</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${fundingPct}%` }]} />
              </View>
            </View>

            <View style={styles.rowBetween}>
              <Text style={styles.meta}>
                For {item.votesFor} · Against {item.votesAgainst} · Abstain {item.votesAbstain} ({approval}%)
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setSelectedProposalId(item.id)}
              style={styles.inspectBtn}
            >
              <Text style={styles.inspectBtnText}>Inspect, Vote &amp; Pledge</Text>
            </TouchableOpacity>
          </View>
        );
      })
      )}

      {/* My Portfolio & Pledges */}
      <View style={styles.card}>
        <Text style={styles.badge}>MY PORTFOLIO &amp; PLEDGES</Text>
        <Text style={styles.meta}>
          {pledges.length} Pledges · {votedProposals.length} Governance Votes
        </Text>

        {pledges.map((plg) => (
          <View key={plg.id} style={styles.portfolioRow}>
            <View style={styles.portfolioText}>
              <Text style={styles.portfolioTitle}>{plg.proposalTitle}</Text>
              <Text style={styles.meta}>
                {plg.pledgeType} · {plg.status} · {plg.createdAt}
              </Text>
            </View>
            <Text style={styles.goldAmount}>EUR {plg.amountEur.toLocaleString()}</Text>
          </View>
        ))}

        {votedProposals.map((vp) => (
          <TouchableOpacity
            key={vp.id}
            onPress={() => setSelectedProposalId(vp.id)}
            style={styles.portfolioRow}
          >
            <View style={styles.portfolioText}>
              <Text style={styles.portfolioTitle}>{vp.title}</Text>
              <Text style={styles.meta}>{vp.location}</Text>
            </View>
            <Text style={styles.votePill}>
              {vp.userVote === 'for' ? 'APPROVE' : vp.userVote === 'against' ? 'REJECT' : 'ABSTAIN'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Proposal Detail, Live Voting & Capital Pledge Modal */}
      <Modal
        visible={Boolean(selectedProposal)}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedProposalId(null)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            {selectedProposal && (
              <View style={styles.modalCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.badge}>
                    {CATEGORY_DISPLAY_LABELS[selectedProposal.category]} · {selectedProposal.status}
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedProposalId(null)}>
                    <Text style={styles.closeText}>Close</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalTitle}>{selectedProposal.title}</Text>
                <Text style={styles.meta}>
                  {selectedProposal.location} · Proposed by {selectedProposal.proposedBy}
                </Text>
                <Text style={styles.cardBody}>{selectedProposal.summary}</Text>

                {/* Funding Summary */}
                <View style={styles.progressWrap}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.meta}>
                      EUR {selectedProposal.pledgedEur.toLocaleString()} / EUR{' '}
                      {selectedProposal.targetBudgetEur.toLocaleString()}
                    </Text>
                    <Text style={styles.goldMeta}>
                      {calculateFundingPercentage(
                        selectedProposal.pledgedEur,
                        selectedProposal.targetBudgetEur
                      )}
                      % Funded
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${calculateFundingPercentage(
                            selectedProposal.pledgedEur,
                            selectedProposal.targetBudgetEur
                          )}%`,
                        },
                      ]}
                    />
                  </View>
                </View>

                {/* Live Voting */}
                <Text style={styles.badge}>LIVE GOVERNANCE VOTE</Text>
                <View style={styles.voteRow}>
                  <TouchableOpacity
                    onPress={() => handleVote(selectedProposal.id, 'for')}
                    style={[
                      styles.voteBtn,
                      selectedProposal.userVote === 'for' && styles.voteForActive,
                    ]}
                  >
                    <Text style={styles.voteBtnText}>Approve ({selectedProposal.votesFor})</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleVote(selectedProposal.id, 'against')}
                    style={[
                      styles.voteBtn,
                      selectedProposal.userVote === 'against' && styles.voteAgainstActive,
                    ]}
                  >
                    <Text style={styles.voteBtnText}>Reject ({selectedProposal.votesAgainst})</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleVote(selectedProposal.id, 'abstain')}
                    style={[
                      styles.voteBtn,
                      selectedProposal.userVote === 'abstain' && styles.voteAbstainActive,
                    ]}
                  >
                    <Text style={styles.voteBtnText}>
                      Abstain ({selectedProposal.votesAbstain})
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Capital Pledge Flow */}
                {selectedProposal.status === 'Active Vote' ? (
                  <View style={styles.pledgeSection}>
                    <Text style={styles.badge}>COMMIT CAPITAL PLEDGE (EUR)</Text>
                    <TextInput
                      value={pledgeAmount}
                      onChangeText={setPledgeAmount}
                      placeholder="Amount in EUR"
                      placeholderTextColor="#6b7280"
                      keyboardType="numeric"
                      style={styles.input}
                    />
                    <View style={styles.twoCol}>
                      {(['Non-Binding', 'Active Commitment'] as const).map((pt) => (
                        <TouchableOpacity
                          key={pt}
                          onPress={() => setPledgeType(pt)}
                          style={[
                            styles.chip,
                            styles.halfInput,
                            pledgeType === pt && styles.chipActive,
                          ]}
                        >
                          <Text
                            style={[styles.chipText, pledgeType === pt && styles.chipTextActive]}
                          >
                            {pt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <TextInput
                      value={pledgeNotes}
                      onChangeText={setPledgeNotes}
                      placeholder="Optional note"
                      placeholderTextColor="#6b7280"
                      style={styles.input}
                    />
                    <TouchableOpacity
                      disabled={submittingPledge}
                      onPress={handleSubmitPledge}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.primaryBtnText}>
                        {submittingPledge ? 'Recording Pledge...' : 'Submit Capital Pledge'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.meta}>
                    Capital pledges open once this proposal enters Active Vote.
                  </Text>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionHeading: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  newProposalBtn: {
    backgroundColor: '#f59e0b',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  newProposalBtnText: { color: '#000000', fontSize: 11, fontWeight: '800' },
  chipScroll: { marginBottom: 10 },
  chip: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1f2937',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    marginRight: 8,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
  chipText: { color: '#d1d5db', fontSize: 11, fontWeight: '600' },
  chipTextActive: { color: '#000000', fontWeight: '700' },
  statusFilterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  statusChipActive: { backgroundColor: '#064e3b', borderColor: '#10b981' },
  statusChipText: { color: '#9ca3af', fontSize: 11, fontWeight: '600' },
  statusChipTextActive: { color: '#6ee7b7', fontWeight: '700' },
  card: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: '#1f2937',
    marginBottom: 12,
  },
  proposalImage: { width: '100%', height: 150, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#253345' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { color: '#fbbf24', fontSize: 11, fontWeight: '700', marginBottom: 4 },
  statusBadge: { color: '#6ee7b7', fontSize: 11, fontWeight: '700' },
  cardTitle: { color: '#ffffff', fontSize: 15, fontWeight: '700', marginBottom: 6 },
  cardBody: { color: '#d1d5db', fontSize: 13, lineHeight: 19, marginBottom: 6 },
  meta: { color: '#9ca3af', fontSize: 11 },
  goldMeta: { color: '#fbbf24', fontSize: 11, fontWeight: '700' },
  progressWrap: { marginVertical: 8 },
  progressTrack: {
    height: 7,
    backgroundColor: '#090d16',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1f2937',
    marginTop: 4,
  },
  progressFill: { height: '100%', backgroundColor: '#10b981' },
  inspectBtn: {
    marginTop: 10,
    backgroundColor: '#1f2937',
    borderWidth: 1,
    borderColor: '#f59e0b',
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  inspectBtnText: { color: '#fbbf24', fontSize: 12, fontWeight: '700' },
  portfolioRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1f2937',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  portfolioText: { flex: 1 },
  portfolioTitle: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  goldAmount: { color: '#fbbf24', fontSize: 12, fontWeight: '800' },
  votePill: { color: '#6ee7b7', fontSize: 11, fontWeight: '800' },
  input: {
    backgroundColor: '#090d16',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#ffffff',
    fontSize: 12,
    marginBottom: 8,
  },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  twoCol: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  halfInput: { flex: 1, marginRight: 0 },
  primaryBtn: {
    backgroundColor: '#f59e0b',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#000000', fontSize: 12, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
  },
  modalScroll: { padding: 16, flexGrow: 1, justifyContent: 'center' },
  modalCard: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  closeText: { color: '#fbbf24', fontSize: 12, fontWeight: '700' },
  modalTitle: { color: '#ffffff', fontSize: 18, fontWeight: '800', marginVertical: 6 },
  voteRow: { flexDirection: 'row', gap: 6, marginTop: 6, marginBottom: 14 },
  voteBtn: {
    flex: 1,
    backgroundColor: '#1f2937',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  voteForActive: { backgroundColor: '#10b981' },
  voteAgainstActive: { backgroundColor: '#ef4444' },
  voteAbstainActive: { backgroundColor: '#6b7280' },
  voteBtnText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
  pledgeSection: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1f2937',
  },
  successText: {
    color: '#6ee7b7',
    backgroundColor: '#022c22',
    padding: 10,
    borderRadius: 8,
    fontSize: 12,
    marginBottom: 10,
  },
  errorText: {
    color: '#fca5a5',
    backgroundColor: '#450a0a',
    padding: 10,
    borderRadius: 8,
    fontSize: 12,
    marginBottom: 10,
  },
});
