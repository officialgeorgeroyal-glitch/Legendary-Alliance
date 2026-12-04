'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { fetchAllianceDashboard } from '@/lib/services/alliance-service';

type DashboardData = Awaited<ReturnType<typeof fetchAllianceDashboard>>;
const euro = (value: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value);

export default function AllianceDashboard() {
  const supabase = createClient();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await fetchAllianceDashboard(supabase)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to load Alliance data.'); }
    finally { setLoading(false); }
  }, [supabase]);
  useEffect(() => { void load(); }, [load]);

  if (loading) return <section className="glass-card rounded-3xl p-8 text-slate-300" aria-live="polite">Loading your Alliance dashboard…</section>;
  if (error) return <section className="glass-card rounded-3xl p-8"><p className="text-rose-300">{error}</p><div className="mt-4 flex gap-4"><button onClick={() => void load()} className="text-gold-300 underline">Retry</button><Link href="/auth/login" className="text-gold-300 underline">Sign in</Link></div></section>;
  if (!data) return null;

  return <section className="space-y-6">
    <header className="relative isolate overflow-hidden rounded-3xl border border-gold-500/25 p-6 shadow-2xl sm:p-8">
      <img src="/images/alliance-hero.png" alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/95 via-slate-950/85 to-emerald-950/55" />
      <div className="flex items-center gap-4">
        <img src="/images/alliance-crest.png" alt="Legendary Alliance crest" className="h-16 w-16 rounded-full border border-gold-400/40 bg-slate-950/60 object-cover sm:h-20 sm:w-20" />
        <div>
          <p className="text-xs uppercase tracking-widest text-gold-300">Member dashboard</p>
          <h1 className="mt-2 text-3xl font-bold text-white">Welcome, {data.profile.full_name}</h1>
          <p className="mt-2 text-sm text-slate-200">{data.profile.membership_tier} member · KYC {data.profile.kyc_status} · {Number(data.profile.loyalty_points)} loyalty points</p>
        </div>
      </div>
    </header>
    <div className="grid gap-4 sm:grid-cols-3">
      {[
        ['Total pooled funds', euro(data.totalPooledEur)],
        ['Your contributions', euro(data.memberContributionEur)],
        ['Active campaigns', String(data.activeCampaigns.length)],
      ].map(([label, value]) => <article key={label} className="glass-card rounded-2xl border border-slate-800 p-5"><p className="text-xs uppercase text-slate-400">{label}</p><p className="mt-2 text-2xl font-bold text-white">{value}</p></article>)}
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="glass-card rounded-2xl border border-slate-800 p-5"><div className="flex items-center justify-between"><h2 className="font-bold text-white">Active acquisition campaigns</h2><Link href="#acquisitions" className="text-xs text-gold-300">View marketplace ↓</Link></div>
        {data.activeCampaigns.length ? <ul className="mt-4 space-y-3">{data.activeCampaigns.slice(0, 4).map((campaign) => <li key={campaign.id} className="border-t border-slate-800 pt-3"><p className="text-sm font-semibold text-slate-100">{campaign.title}</p><p className="text-xs text-slate-400">{campaign.category} · {campaign.location} · Target {euro(Number(campaign.target_budget_eur))}</p></li>)}</ul> : <p className="mt-4 text-sm text-slate-400">No active campaigns yet.</p>}
      </section>
      <section className="glass-card rounded-2xl border border-slate-800 p-5"><h2 className="font-bold text-white">Recent activity</h2>
        {data.recentActivity.length ? <ul className="mt-4 space-y-3">{data.recentActivity.map((item) => <li key={item.id} className="border-t border-slate-800 pt-3"><p className="text-sm text-slate-200">{item.text}</p><time className="text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</time></li>)}</ul> : <p className="mt-4 text-sm text-slate-400">Activity will appear when campaigns or contributions are recorded.</p>}
      </section>
    </div>
  </section>;
}
