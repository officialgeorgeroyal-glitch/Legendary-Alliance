'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Filter,
  MapPin,
  PlusCircle,
  Scale,
  Send,
  ThumbsDown,
  ThumbsUp,
  MinusCircle,
  X,
  Briefcase,
  AlertCircle,
} from 'lucide-react';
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
} from '@/lib/proposals';
import { createClient } from '@/lib/supabase/client';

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

export default function AssetGovernanceWorkspace() {
  const supabase = createClient();

  const [proposals, setProposals] = useState<AssetProposal[]>(SEED_PROPOSALS);
  const [pledges, setPledges] = useState<CapitalPledgeRecord[]>(SEED_PLEDGES);
  const [loadingProposals, setLoadingProposals] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active Vote' | 'Due Diligence'>('All');
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(false);

  // Feedback banner
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Create Proposal Form
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<AssetCategory>('Football Club');
  const [newLocation, setNewLocation] = useState('');
  const [newBudgetEur, setNewBudgetEur] = useState('1250000');
  const [newStatus, setNewStatus] = useState<ProposalStatus>('Active Vote');
  const [newSummary, setNewSummary] = useState('');
  const [submittingProposal, setSubmittingProposal] = useState(false);

  // Capital Pledge Form (inside Detail Modal)
  const [pledgeAmountEur, setPledgeAmountEur] = useState('5000');
  const [pledgeType, setPledgeType] = useState<'Non-Binding' | 'Active Commitment'>('Non-Binding');
  const [pledgeNotes, setPledgeNotes] = useState('');
  const [submittingPledge, setSubmittingPledge] = useState(false);

  const loadWorkspace = async () => {
    setLoadingProposals(true);
    setLoadError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setIsSignedIn(Boolean(user));

      const [liveProposals, myPledges] = await Promise.all([
        fetchLiveProposals(supabase),
        fetchMyCapitalPledges(supabase),
      ]);

      setProposals(liveProposals);
      if (user) {
        setPledges(myPledges);
      }
    } catch (err: any) {
      setLoadError(
        err?.message || 'Network unavailable. Showing cached Alliance seed proposals.'
      );
    } finally {
      setLoadingProposals(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, [supabase]);

  const filteredProposals = useMemo(() => {
    return proposals.filter((p) => {
      const catMatch = matchesCategoryFilter(p.category, categoryFilter);
      const statusMatch = statusFilter === 'All' ? true : p.status === statusFilter;
      return catMatch && statusMatch;
    });
  }, [proposals, categoryFilter, statusFilter]);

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

    if (!isSignedIn) {
      setBanner({
        type: 'success',
        text: 'Vote recorded in preview mode. Sign in to persist votes to Supabase.',
      });
      return;
    }

    try {
      await castLiveVote(proposalId, choice, supabase);
      setProposals(await fetchLiveProposals(supabase));
      setBanner({ type: 'success', text: 'Your governance vote has been recorded.' });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Unable to persist vote.' });
    }
  };

  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const parsedBudget = Number(newBudgetEur);
    if (newTitle.trim().length < 5) {
      setBanner({ type: 'error', text: 'Proposal title must be at least 5 characters.' });
      return;
    }
    if (!newLocation.trim()) {
      setBanner({ type: 'error', text: 'Target location is required.' });
      return;
    }
    if (!Number.isFinite(parsedBudget) || parsedBudget < 1000) {
      setBanner({ type: 'error', text: 'Target budget must be at least EUR 1,000.' });
      return;
    }
    if (newSummary.trim().length < 20) {
      setBanner({
        type: 'error',
        text: 'Please provide an executive summary of at least 20 characters.',
      });
      return;
    }

    setSubmittingProposal(true);
    try {
      let createdId = `PROP-${Date.now().toString().slice(-4)}`;
      if (isSignedIn) {
        const created = await createLiveProposal(
          {
            title: newTitle.trim(),
            category: newCategory,
            location: newLocation.trim(),
            targetBudgetEur: parsedBudget,
            summary: newSummary.trim(),
            status: newStatus,
          },
          supabase
        );
        if (created?.id) createdId = created.id;
      }

      const nextProposal: AssetProposal = {
        id: createdId,
        title: newTitle.trim(),
        category: newCategory,
        location: newLocation.trim(),
        targetBudgetEur: parsedBudget,
        pledgedEur: 0,
        summary: newSummary.trim(),
        proposedBy: isSignedIn ? 'You (Verified Member)' : 'Preview Member',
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
      setBanner({
        type: 'success',
        text: isSignedIn
          ? 'Acquisition proposal published to Legendary Alliance.'
          : 'Proposal added in preview mode.',
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to submit proposal.' });
    } finally {
      setSubmittingProposal(false);
    }
  };

  const handleSubmitPledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProposal) return;
    setBanner(null);

    const amount = Number(pledgeAmountEur);
    if (!Number.isFinite(amount) || amount < 100) {
      setBanner({ type: 'error', text: 'Minimum capital pledge is EUR 100.' });
      return;
    }

    setSubmittingPledge(true);
    try {
      let pointsAwarded = Math.max(10, Math.floor(amount / 10));
      let pledgeId = `PLG-${Date.now().toString().slice(-4)}`;

      if (isSignedIn) {
        const res = await submitCapitalPledge(
          {
            proposalId: selectedProposal.id,
            amountEur: amount,
            pledgeType,
            notes: pledgeNotes,
          },
          supabase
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
      if (isSignedIn) await loadWorkspace();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Unable to submit capital pledge.' });
    } finally {
      setSubmittingPledge(false);
    }
  };

  return (
    <div className="space-y-8">
      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
            banner.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/50 border-red-500/40 text-red-200'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* MAIN GRID: Proposals Feed + Create Proposal Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white font-display">
                Asset Acquisition &amp; Governance Feed
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Filter active votes and due-diligence deals, cast governance votes, and pledge capital
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-slate-300">
              {filteredProposals.length} Proposals
            </span>
          </div>

          {/* Category & Status Filters */}
          <div className="glass-card p-4 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1 mr-1">
                <Filter className="w-3.5 h-3.5 text-gold-400" />
                Category:
              </span>
              {CATEGORY_FILTERS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    categoryFilter === cat
                      ? 'bg-gold-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-gold-500/40'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
                Status:
              </span>
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    statusFilter === st
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                      : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Offline / Network Error Banner */}
          {loadError && (
            <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={loadWorkspace}
                className="px-3 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 font-semibold hover:bg-amber-500/30 flex-shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* Proposals List / Loading Skeletons / Empty State */}
          <div className="space-y-4">
            {loadingProposals ? (
              [1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="glass-card p-6 rounded-2xl border border-slate-800 space-y-3 animate-pulse"
                >
                  <div className="h-4 w-32 bg-slate-800 rounded" />
                  <div className="h-6 w-3/4 bg-slate-800 rounded" />
                  <div className="h-12 w-full bg-slate-900 rounded" />
                  <div className="h-2 w-full bg-slate-800 rounded-full" />
                </div>
              ))
            ) : filteredProposals.length === 0 ? (
              <div className="glass-card p-8 rounded-2xl border border-slate-800 text-center space-y-3">
                <p className="text-sm font-bold text-white">
                  No proposals match your current filters
                </p>
                <p className="text-xs text-slate-400">
                  Reset the category or status filter to view all active and due-diligence opportunities.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('All');
                    setStatusFilter('All');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-gold-500 text-slate-950 hover:brightness-110"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              filteredProposals.map((prop) => {
              const approval = calculateApprovalPercentage(prop.votesFor, prop.votesAgainst);
              const fundingPct = calculateFundingPercentage(prop.pledgedEur, prop.targetBudgetEur);

              return (
                <div
                  key={prop.id}
                  className="glass-card overflow-hidden rounded-2xl border border-slate-800 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold-500/40 hover:shadow-xl hover:shadow-emerald-950/30"
                >
                  <img src={prop.imageUrl} alt={CATEGORY_IMAGE_ALT[prop.category]} className="h-44 w-full object-cover" />
                  <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded bg-gold-500/10 text-gold-400 border border-gold-500/20 mr-2">
                        {CATEGORY_DISPLAY_LABELS[prop.category]}
                      </span>
                      <span className="text-xs text-slate-400 inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-500" />
                        <strong className="text-slate-200">{prop.location}</strong>
                      </span>
                      <h3 className="text-lg font-bold text-white mt-1.5">{prop.title}</h3>
                    </div>

                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                        prop.status === 'Active Vote'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : prop.status === 'Due Diligence'
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                            : 'bg-slate-900 border-gold-500/30 text-gold-300'
                      }`}
                    >
                      {prop.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{prop.summary}</p>

                  {/* Funding Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        Pooled Pledges:{' '}
                        <strong className="text-white">EUR {prop.pledgedEur.toLocaleString()}</strong> / EUR{' '}
                        {prop.targetBudgetEur.toLocaleString()}
                      </span>
                      <span className="font-bold text-gold-400">{fundingPct}% Funded</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-gold-400 to-emerald-400 transition-all"
                        style={{ width: `${fundingPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Vote Tally & Action Row */}
                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-3 text-slate-300">
                      <span className="text-emerald-300 font-semibold">
                        Approve: {prop.votesFor}
                      </span>
                      <span className="text-red-300 font-semibold">Reject: {prop.votesAgainst}</span>
                      <span className="text-slate-400">Abstain: {prop.votesAbstain}</span>
                      <span className="text-gold-400 font-bold">({approval}% Approval)</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedProposalId(prop.id)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-gold-400 to-amber-600 text-slate-950 hover:brightness-110 transition-all"
                    >
                      Inspect, Vote &amp; Pledge
                    </button>
                  </div>
                  </div>
                </div>
              );
            })
            )}
          </div>
        </div>

        {/* Right Column: Create Proposal Form */}
        <div className="space-y-6">
          <div className="glass-card p-6 rounded-2xl border border-gold-500/25 shadow-xl">
            <div className="flex items-center space-x-2 text-gold-400 mb-2">
              <PlusCircle className="w-5 h-5" />
              <h3 className="text-base font-bold text-white font-display">
                Submit Acquisition Proposal
              </h3>
            </div>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Propose a football club, training facility, hospitality venue, or football technology acquisition to the Alliance.
            </p>

            <form onSubmit={handleCreateProposal} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Proposal Title
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Belgian Challenger Pro League Club"
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-gold-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as AssetCategory)}
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-gold-500"
                >
                  <option value="Football Club">Football Club</option>
                  <option value="Training Facility">Training Facility</option>
                  <option value="Hospitality Venue">Hospitality</option>
                  <option value="Football Technology">Football Tech</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    required
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="e.g. Lisbon, Portugal"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Target Budget (EUR)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={newBudgetEur}
                    onChange={(e) => setNewBudgetEur(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Initial Stage
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as ProposalStatus)}
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-gold-500"
                >
                  <option value="Active Vote">Active Vote</option>
                  <option value="Due Diligence">Due Diligence</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Executive Summary
                </label>
                <textarea
                  required
                  rows={3}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Detail deal thesis, target ownership structure, and revenue/academy upside."
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-gold-500"
                />
              </div>

              <button
                type="submit"
                disabled={submittingProposal}
                className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-gradient-to-r from-gold-400 via-gold-500 to-amber-600 text-slate-950 shadow-gold-glow hover:brightness-110 transition-all flex items-center justify-center space-x-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingProposal ? 'Publishing...' : 'Publish Proposal'}</span>
              </button>
            </form>

            <div className="mt-4 pt-3 border-t border-slate-800/80 text-[10px] text-slate-500 flex items-center space-x-1.5">
              <Scale className="w-3.5 h-3.5 flex-shrink-0 text-gold-500" />
              <span>
                All acquisitions are subject to collective governance vote and regulated SPV structuring.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* MY PORTFOLIO & PLEDGES */}
      <div className="glass-card p-6 rounded-2xl border border-slate-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <h2 className="text-lg font-bold text-white font-display flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-gold-400" />
            <span>My Portfolio &amp; Pledges</span>
          </h2>
          <span className="text-xs text-slate-400">
            {pledges.length} Pledges · {votedProposals.length} Governance Votes
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Pledges List */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gold-400">
              Capital Pledges (EUR)
            </h3>
            {pledges.length === 0 ? (
              <p className="text-xs text-slate-400">
                No capital pledges recorded yet. Select an Active Vote proposal to pledge.
              </p>
            ) : (
              pledges.map((plg) => (
                <div
                  key={plg.id}
                  className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-white">{plg.proposalTitle}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {CATEGORY_DISPLAY_LABELS[plg.proposalCategory]} · {plg.pledgeType} · {plg.createdAt}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-extrabold text-gold-400">
                      EUR {plg.amountEur.toLocaleString()}
                    </p>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {plg.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Voted Proposals */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gold-400">
              Proposals You Voted On
            </h3>
            {votedProposals.length === 0 ? (
              <p className="text-xs text-slate-400">
                You have not cast any governance votes yet.
              </p>
            ) : (
              votedProposals.map((vp) => (
                <div
                  key={vp.id}
                  onClick={() => setSelectedProposalId(vp.id)}
                  className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-gold-500/40 cursor-pointer flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-white">{vp.title}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {vp.location} · {vp.status}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase ${
                      vp.userVote === 'for'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : vp.userVote === 'against'
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {vp.userVote === 'for'
                      ? 'Approve'
                      : vp.userVote === 'against'
                        ? 'Reject'
                        : 'Abstain'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* PROPOSAL DETAIL, LIVE VOTING & CAPITAL PLEDGE MODAL */}
      {selectedProposal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-2xl w-full glass-card rounded-2xl border border-gold-500/35 p-6 space-y-5 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded bg-gold-500/15 text-gold-400 border border-gold-500/30">
                  {CATEGORY_DISPLAY_LABELS[selectedProposal.category]} · {selectedProposal.status}
                </span>
                <h3 className="text-xl font-bold text-white mt-2">{selectedProposal.title}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  {selectedProposal.location} · Proposed by {selectedProposal.proposedBy}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProposalId(null)}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">{selectedProposal.summary}</p>

            {/* Funding Progress */}
            <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Capital Target</span>
                <span className="font-bold text-white">
                  EUR {selectedProposal.targetBudgetEur.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Total Pooled Pledges</span>
                <span className="font-bold text-gold-400">
                  EUR {selectedProposal.pledgedEur.toLocaleString()} (
                  {calculateFundingPercentage(
                    selectedProposal.pledgedEur,
                    selectedProposal.targetBudgetEur
                  )}
                  %)
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-gold-400 to-emerald-400"
                  style={{
                    width: `${calculateFundingPercentage(
                      selectedProposal.pledgedEur,
                      selectedProposal.targetBudgetEur
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Live Governance Voting */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gold-400">
                Cast or Change Governance Vote
              </h4>
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleVote(selectedProposal.id, 'for')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                    selectedProposal.userVote === 'for'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-900 text-emerald-300 border-slate-800 hover:border-emerald-500/50'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>Approve ({selectedProposal.votesFor})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleVote(selectedProposal.id, 'against')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                    selectedProposal.userVote === 'against'
                      ? 'bg-red-500 text-white border-red-400'
                      : 'bg-slate-900 text-red-300 border-slate-800 hover:border-red-500/50'
                  }`}
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                  <span>Reject ({selectedProposal.votesAgainst})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleVote(selectedProposal.id, 'abstain')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all ${
                    selectedProposal.userVote === 'abstain'
                      ? 'bg-slate-200 text-slate-950 border-white'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-500'
                  }`}
                >
                  <MinusCircle className="w-3.5 h-3.5" />
                  <span>Abstain ({selectedProposal.votesAbstain})</span>
                </button>
              </div>
            </div>

            {/* Capital Pledge Flow (for Active Vote proposals) */}
            {selectedProposal.status === 'Active Vote' ? (
              <form
                onSubmit={handleSubmitPledge}
                className="p-4 rounded-xl bg-slate-950/90 border border-gold-500/25 space-y-3"
              >
                <h4 className="text-xs font-bold uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                  <Coins className="w-4 h-4" />
                  <span>Commit Capital Pledge (EUR)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Amount (EUR)</label>
                    <input
                      type="number"
                      min={100}
                      required
                      value={pledgeAmountEur}
                      onChange={(e) => setPledgeAmountEur(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-gold-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Commitment Type</label>
                    <select
                      value={pledgeType}
                      onChange={(e) =>
                        setPledgeType(e.target.value as 'Non-Binding' | 'Active Commitment')
                      }
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-gold-500"
                    >
                      <option value="Non-Binding">Non-Binding Indication</option>
                      <option value="Active Commitment">Active Capital Commitment</option>
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  value={pledgeNotes}
                  onChange={(e) => setPledgeNotes(e.target.value)}
                  placeholder="Optional syndicate note or tranche reference"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-gold-500"
                />
                <button
                  type="submit"
                  disabled={submittingPledge}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-gradient-to-r from-gold-400 via-gold-500 to-amber-600 text-slate-950 hover:brightness-110 transition-all disabled:opacity-50"
                >
                  {submittingPledge ? 'Recording contribution…' : 'Contribute Funds'}
                </button>
              </form>
            ) : (
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-400">
                Capital pledges open once this proposal enters the <strong>Active Vote</strong> stage.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
