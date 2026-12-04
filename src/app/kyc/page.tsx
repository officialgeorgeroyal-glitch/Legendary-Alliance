'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileCheck,
  Lock,
  Shield,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  MemberKycStatus,
  MemberProfile,
  createDemoMemberProfile,
  extractDocumentLast4,
  fetchOrCreateMemberProfile,
  maskIdentityNumber,
  validateKycInput,
} from '@/lib/memberProfile';

const DOCUMENT_TYPES = [
  'Passport',
  'National ID / Residence Card',
  'Driver License',
];

export default function KycPage() {
  const supabase = createClient();

  const [profile, setProfile] = useState<MemberProfile>(createDemoMemberProfile());
  const [isLiveSession, setIsLiveSession] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [legalName, setLegalName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [documentType, setDocumentType] = useState('Passport');
  const [documentCountry, setDocumentCountry] = useState('Portugal');
  const [documentNumber, setDocumentNumber] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || !active) {
          if (active) setLoading(false);
          return;
        }
        const loaded = await fetchOrCreateMemberProfile(supabase, user);
        if (!active) return;
        setIsLiveSession(true);
        setProfile(loaded);
        setLegalName(loaded.full_name);
        setPhoneNumber(loaded.phone_number ?? '');
        setDocumentType(loaded.kyc_document_type || 'Passport');
        setDocumentCountry(loaded.kyc_document_country || loaded.country || 'Portugal');
      } catch {
        // Keep preview fallback when unconfigured
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, [supabase]);

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const errors = validateKycInput({
      legalName,
      documentType,
      documentCountry,
      documentNumber,
      phoneNumber,
    });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setFeedback({
        type: 'error',
        text: 'Please resolve the highlighted KYC validation errors before submitting.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const nextStatus: MemberKycStatus = 'Under Review';
      const last4 = extractDocumentLast4(documentNumber);
      const submittedAt = new Date().toISOString();

      const updates = {
        full_name: legalName.trim(),
        phone_number: phoneNumber.trim(),
        country: documentCountry.trim(),
        kyc_status: nextStatus,
        kyc_document_type: documentType,
        kyc_document_country: documentCountry.trim(),
        kyc_document_last4: last4,
        kyc_submitted_at: submittedAt,
      };

      if (isLiveSession) {
        const { error } = await supabase
          .from('profiles')
          .update(updates)
          .eq('id', profile.id);
        if (error) throw error;
      }

      setProfile((prev) => ({
        ...prev,
        ...updates,
      }));
      setDocumentNumber('');
      setFeedback({
        type: 'success',
        text: `KYC submitted (${documentType} · ****-${last4}). Verification status is now Under Review.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Unable to submit KYC verification.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadgeClass =
    profile.kyc_status === 'Verified'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : profile.kyc_status === 'Under Review'
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
        : 'bg-slate-800 text-slate-300 border-slate-700';

  return (
    <div className="min-h-screen bg-slate-950 text-white py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gold-500/20 pb-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-gold-400 font-semibold">
              Identity &amp; Compliance
            </p>
            <h1 className="text-3xl font-bold font-display mt-1">Member KYC Verification</h1>
            <p className="text-sm text-slate-400 mt-1">
              Protected by Supabase Row Level Security — only you can view or update your identity record.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${statusBadgeClass}`}>
              KYC Status: {profile.kyc_status}
            </span>
            <Link
              href="/profile"
              className="px-4 py-2 rounded-xl border border-gold-500/30 bg-gold-500/10 text-xs font-semibold text-gold-300 hover:bg-gold-500/20 inline-flex items-center gap-1.5"
            >
              <span>Profile &amp; Portfolio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-4 rounded-xl border text-xs flex items-center gap-2.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/50 border-red-500/40 text-red-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {profile.kyc_document_last4 && (
          <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <FileCheck className="w-5 h-5 text-gold-400" />
              <div>
                <p className="text-sm font-semibold text-white">
                  {profile.kyc_document_type || 'Government ID'} ({profile.kyc_document_country || profile.country})
                </p>
                <p className="text-xs text-slate-400">
                  Reference: {maskIdentityNumber(profile.kyc_document_last4)} · Status: {profile.kyc_status}
                </p>
              </div>
            </div>
            <span className="text-[11px] text-emerald-300 inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" />
              RLS Protected
            </span>
          </div>
        )}

        <form
          onSubmit={handleSubmitKyc}
          className="rounded-2xl bg-slate-900/70 border border-gold-500/20 p-6 space-y-5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-gold-300">
            <Shield className="w-4 h-4" />
            <span>Submit / Update Identity Verification</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Legal Full Name</label>
              <input
                type="text"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                placeholder="Full legal name on ID"
                className={`w-full rounded-xl bg-slate-950 border px-3.5 py-2.5 text-sm text-white focus:outline-none ${
                  fieldErrors.legalName ? 'border-red-500' : 'border-slate-800 focus:border-gold-500'
                }`}
              />
              {fieldErrors.legalName && (
                <p className="text-[11px] text-red-400 mt-1">{fieldErrors.legalName}</p>
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Contact Phone Number</label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+351 912 345 678"
                className={`w-full rounded-xl bg-slate-950 border px-3.5 py-2.5 text-sm text-white focus:outline-none ${
                  fieldErrors.phoneNumber ? 'border-red-500' : 'border-slate-800 focus:border-gold-500'
                }`}
              />
              {fieldErrors.phoneNumber && (
                <p className="text-[11px] text-red-400 mt-1">{fieldErrors.phoneNumber}</p>
              )}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Document Type</label>
              <select
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-gold-500"
              >
                {DOCUMENT_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Issuing Country</label>
              <input
                type="text"
                value={documentCountry}
                onChange={(e) => setDocumentCountry(e.target.value)}
                placeholder="Portugal, Nigeria, United Kingdom..."
                className={`w-full rounded-xl bg-slate-950 border px-3.5 py-2.5 text-sm text-white focus:outline-none ${
                  fieldErrors.documentCountry ? 'border-red-500' : 'border-slate-800 focus:border-gold-500'
                }`}
              />
              {fieldErrors.documentCountry && (
                <p className="text-[11px] text-red-400 mt-1">{fieldErrors.documentCountry}</p>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">
                Document Reference Number (only last 4 digits are stored)
              </label>
              <input
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder="Enter passport or national ID number"
                className={`w-full rounded-xl bg-slate-950 border px-3.5 py-2.5 text-sm text-white focus:outline-none ${
                  fieldErrors.documentNumber ? 'border-red-500' : 'border-slate-800 focus:border-gold-500'
                }`}
              />
              {fieldErrors.documentNumber && (
                <p className="text-[11px] text-red-400 mt-1">{fieldErrors.documentNumber}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-slate-400">
              {loading
                ? 'Syncing live session...'
                : isLiveSession
                  ? 'Connected to live Supabase Auth & RLS'
                  : 'Preview mode (sign in for live Supabase persistence)'}
            </span>
            <button
              type="submit"
              disabled={submitting || loading}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-gold-400 to-amber-500 text-slate-950 text-xs font-bold hover:brightness-110 disabled:opacity-50"
            >
              {submitting ? 'Submitting KYC...' : 'Submit KYC Verification'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
