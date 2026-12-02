'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Award,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  Globe,
  LogOut,
  MapPin,
  Share2,
  ShieldCheck,
  Sparkles,
  User,
  AlertCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  CLUB_TIER_CONFIG,
  MemberKycStatus,
  MemberProfile,
  createDemoMemberProfile,
  getTierProgress,
  maskIdentityNumber,
  normalizeKycStatus,
  normalizeLoyaltyTier,
} from '@/lib/memberProfile';

export default function ProfilePage() {
  const router = useRouter();
  const supabase = createClient();

  const [profile, setProfile] = useState<MemberProfile>(createDemoMemberProfile());
  const [isLiveSession, setIsLiveSession] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [submittingKyc, setSubmittingKyc] = useState(false);
  const [copiedReferral, setCopiedReferral] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Editable Profile Form
  const [fullName, setFullName] = useState(profile.full_name);
  const [city, setCity] = useState(profile.city ?? '');
  const [country, setCountry] = useState(profile.country ?? '');

  // KYC Submission Form
  const [docType, setDocType] = useState('Passport');
  const [docCountry, setDocCountry] = useState(profile.country ?? 'Portugal');
  const [docNumber, setDocNumber] = useState('');
  const [submittedMaskedDoc, setSubmittedMaskedDoc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMemberProfile() {
      try {
        const {
          data: { user },
          error: userErr,
        } = await supabase.auth.getUser();

        if (userErr || !user) {
          if (active) setLoading(false);
          return;
        }

        const { data: row, error: profileErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        if (!active) return;

        if (!profileErr && row) {
          const loaded: MemberProfile = {
            id: row.id,
            full_name: row.full_name || user.user_metadata?.full_name || 'Alliance Member',
            email: row.email || user.email || '',
            city: row.city ?? null,
            country: row.country ?? null,
            loyalty_points: Number(row.loyalty_points ?? 0),
            loyalty_tier: normalizeLoyaltyTier(row.loyalty_tier),
            kyc_status: normalizeKycStatus(row.kyc_status),
            referral_code: row.referral_code ?? null,
            created_at: row.created_at,
          };
          setIsLiveSession(true);
          setProfile(loaded);
          setFullName(loaded.full_name);
          setCity(loaded.city ?? '');
          setCountry(loaded.country ?? '');
          setDocCountry(loaded.country ?? 'Portugal');
        } else {
          const fallback = createDemoMemberProfile({
            id: user.id,
            email: user.email || '',
            full_name: user.user_metadata?.full_name || 'Alliance Member',
            city: user.user_metadata?.city ?? null,
            country: user.user_metadata?.country ?? null,
          });
          setIsLiveSession(true);
          setProfile(fallback);
          setFullName(fallback.full_name);
          setCity(fallback.city ?? '');
          setCountry(fallback.country ?? '');
        }
      } catch {
        // Keep demo profile when Supabase env is unconfigured
      } finally {
        if (active) setLoading(false);
      }
    }

    loadMemberProfile();
    return () => {
      active = false;
    };
  }, [supabase]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (fullName.trim().length < 2) {
      setFeedback({ type: 'error', text: 'Full name must be at least 2 characters.' });
      return;
    }

    setSavingProfile(true);
    try {
      const updates = {
        full_name: fullName.trim(),
        city: city.trim() || null,
        country: country.trim() || null,
      };

      if (isLiveSession) {
        const { error } = await supabase.from('profiles').update(updates).eq('id', profile.id);
        if (error) throw error;
      }

      setProfile((prev) => ({ ...prev, ...updates }));
      setFeedback({ type: 'success', text: 'Member profile updated successfully.' });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Unable to update profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (docNumber.trim().length < 4) {
      setFeedback({
        type: 'error',
        text: 'Enter at least 4 characters for your passport or national ID reference.',
      });
      return;
    }

    setSubmittingKyc(true);
    try {
      const nextStatus: MemberKycStatus = 'Under Review';
      if (isLiveSession) {
        const { error } = await supabase
          .from('profiles')
          .update({ kyc_status: nextStatus })
          .eq('id', profile.id);
        if (error) throw error;
      }

      setSubmittedMaskedDoc(`${docType} (${docCountry}) • ${maskIdentityNumber(docNumber)}`);
      setProfile((prev) => ({ ...prev, kyc_status: nextStatus }));
      setDocNumber('');
      setFeedback({
        type: 'success',
        text: 'KYC verification submitted. Status is now Under Review.',
      });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to submit KYC status.' });
    } finally {
      setSubmittingKyc(false);
    }
  };

  const handleCopyReferral = async () => {
    if (!profile.referral_code) return;
    try {
      await navigator.clipboard.writeText(profile.referral_code);
      setCopiedReferral(true);
      setTimeout(() => setCopiedReferral(false), 2000);
    } catch {
      setFeedback({ type: 'error', text: 'Could not copy referral code to clipboard.' });
    }
  };

  const handleShareReferral = async () => {
    if (!profile.referral_code) return;
    const shareText = `Join Legendary Alliance using my member referral code: ${profile.referral_code}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Legendary Alliance Invitation', text: shareText });
        return;
      } catch {
        // Fall through to clipboard copy
      }
    }
    await handleCopyReferral();
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      router.push('/auth/login');
    }
  };

  const tierMeta = CLUB_TIER_CONFIG[profile.loyalty_tier];
  const progress = getTierProgress(profile.loyalty_points, profile.loyalty_tier);

  const kycBadgeClass =
    profile.kyc_status === 'Verified'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : profile.kyc_status === 'Under Review'
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
        : 'bg-slate-800 text-slate-300 border-slate-700';

  return (
    <div className="min-h-screen bg-slate-950 text-white py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gold-500/20 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-400">
              Legendary Alliance · Member Desk
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white mt-1">
              Member Profile &amp; Club Tier
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {loading
                ? 'Loading member credentials...'
                : isLiveSession
                  ? `Authenticated as ${profile.email}`
                  : 'Preview Mode — Sign in to sync live Supabase profile & KYC records'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {!isLiveSession && (
              <Link
                href="/auth/login"
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-gold-500/40 text-gold-300 hover:bg-gold-500/10 transition-colors"
              >
                Sign In
              </Link>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 border border-slate-700 text-slate-200 hover:border-red-500/50 hover:text-red-300 transition-colors flex items-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/50 border-red-500/40 text-red-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Top Executive Summary Cards */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="glass-card rounded-2xl p-5 border border-slate-800 space-y-3 animate-pulse"
              >
                <div className="h-3 w-24 bg-slate-800 rounded" />
                <div className="h-7 w-32 bg-slate-800 rounded" />
                <div className="h-2 w-full bg-slate-900 rounded-full" />
                <div className="h-8 w-full bg-slate-900 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Club Tier & Points */}
          <div className="glass-card rounded-2xl p-5 border border-gold-500/25 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Club Tier
              </span>
              <Award className="w-4 h-4 text-gold-400" />
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-bold text-gold-400">{profile.loyalty_tier}</span>
              <span className="text-xs font-semibold text-slate-200">
                {profile.loyalty_points.toLocaleString()} pts
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
              <div
                className="h-full bg-gradient-to-r from-gold-400 to-amber-600 transition-all"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400">
              {progress.nextTier
                ? `${progress.pointsToNext.toLocaleString()} pts to ${progress.nextTier}`
                : 'Highest Alliance tier achieved'}
            </p>
            <p className="text-[11px] text-slate-300 leading-relaxed">{tierMeta.perksSummary}</p>
          </div>

          {/* KYC Status */}
          <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                KYC Verification
              </span>
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${kycBadgeClass}`}
              >
                {profile.kyc_status === 'Verified' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Clock className="w-3.5 h-3.5" />
                )}
                {profile.kyc_status}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {profile.kyc_status === 'Verified'
                ? 'Your identity is verified for capital pledges and governance proposals.'
                : profile.kyc_status === 'Under Review'
                  ? 'Compliance review is in progress. You will be notified once verified.'
                  : 'Submit your identity details below to unlock capital pledges and syndicate access.'}
            </p>
            {submittedMaskedDoc && (
              <p className="text-[11px] text-amber-300 font-mono">{submittedMaskedDoc}</p>
            )}
          </div>

          {/* Referral Code */}
          <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Member Referral Code
              </span>
              <Sparkles className="w-4 h-4 text-gold-400" />
            </div>
            <div className="p-3 rounded-xl bg-slate-900/90 border border-gold-500/20 flex items-center justify-between">
              <code className="text-sm font-bold tracking-widest text-gold-300">
                {profile.referral_code || 'LA-PENDING'}
              </code>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyReferral}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                  title="Copy referral code"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleShareReferral}
                  className="p-1.5 rounded-lg bg-gold-500/20 hover:bg-gold-500/30 text-gold-300 transition-colors"
                  title="Share referral code"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              {copiedReferral
                ? 'Copied to clipboard!'
                : 'Share with fellow footballers and executives to earn loyalty points.'}
            </p>
          </div>
          </div>
        )}

        {/* Editable Profile & KYC Forms */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Edit Profile Form */}
          <form
            onSubmit={handleSaveProfile}
            className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <User className="w-4 h-4 text-gold-400" />
                <span>Edit Member Profile</span>
              </h2>
              <span className="text-[11px] text-slate-400">{profile.email}</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-gold-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  City
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Lisbon"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Country
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="Portugal"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-gold-400 via-gold-500 to-amber-600 text-slate-950 hover:brightness-110 transition-all disabled:opacity-50"
            >
              {savingProfile ? 'Saving Changes...' : 'Save Profile'}
            </button>
          </form>

          {/* KYC Verification Submission Flow */}
          <form
            onSubmit={handleSubmitKyc}
            className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-gold-400" />
                <span>KYC Verification Submission</span>
              </h2>
              <Link href="/kyc" className="text-xs text-gold-400 hover:underline">
                Full KYC Log
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Document Type
                </label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-gold-500"
                >
                  <option value="Passport">Passport</option>
                  <option value="National ID">National ID</option>
                  <option value="Residence Card">Residence Card</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Issuing Country
                </label>
                <input
                  type="text"
                  value={docCountry}
                  onChange={(e) => setDocCountry(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-gold-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Identity Reference Number
              </label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder="Enter document number (masked on display)"
                className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-sm text-white focus:outline-none focus:border-gold-500"
              />
            </div>

            <button
              type="submit"
              disabled={submittingKyc || profile.kyc_status === 'Verified'}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-sm bg-slate-900 border border-gold-500/40 text-gold-300 hover:bg-gold-500/10 transition-all disabled:opacity-50"
            >
              {profile.kyc_status === 'Verified'
                ? 'Identity Verified'
                : submittingKyc
                  ? 'Submitting for Review...'
                  : profile.kyc_status === 'Under Review'
                    ? 'Resubmit KYC Details'
                    : 'Submit for KYC Review'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
