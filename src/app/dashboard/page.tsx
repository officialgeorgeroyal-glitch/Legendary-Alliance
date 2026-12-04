'use client';

import AllianceDashboard from '@/components/AllianceDashboard';
import AssetGovernanceWorkspace from '@/components/AssetGovernanceWorkspace';
import NewsBriefsPreview from '@/components/NewsBriefsPreview';

export default function DashboardPage() {
  return <main className="mx-auto min-h-[85vh] max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
    <AllianceDashboard />
    <div id="acquisitions"><AssetGovernanceWorkspace /></div>
    <NewsBriefsPreview />
  </main>;
}
