# Legendary Alliance

Pan-African Football Promotional Club, Governance & Asset Acquisition Syndicate — shared **Next.js (Web)**, **Expo React Native (Mobile)**, and **Supabase** monorepo.

## Architecture

- `src/` — Next.js 14 App Router web application + shared domain/Supabase helpers (`src/lib/`).
- `mobile/` — Expo SDK 52 React Native application sharing `src/lib/*` via Metro (`mobile/metro.config.js`).
- `supabase/` — PostgreSQL schema (`supabase/schema.sql`) and incremental SQL migrations (`supabase/migrations/`).

---

## 1. Supabase Setup

1. Create a Supabase project and open **SQL Editor**.
2. Use the shared app schema as the baseline: run `supabase/schema.sql` once.
3. Then run the applicable incremental migrations in timestamp order. For a fresh project based on `schema.sql`, run:
   - `20261124010000_contributions_referrals_loyalty.sql`
   - `20261202000000_rls_signup_trigger_and_capital_pledges.sql`
   - `20261202010000_proposal_votes_abstain.sql`
   - `20261203000000_onboarding_kyc_rls_and_portfolio.sql`
   - `20261203010000_member_funding_governance.sql`
   - `20261204000000_terms_acceptance_for_shared_schema.sql`

   `20261124000000_phase1_legendary_alliance.sql` is an alternate early schema baseline that creates a different `profiles` table. Do **not** run it on top of `supabase/schema.sql`. If a project was initialized with that alternate baseline, review and reconcile the profile schema before applying the shared app baseline or its later migrations. Back up existing data before schema changes.

The migrations are plain SQL for the Supabase SQL Editor. They install signup profile creation, RLS, contribution/pledge ledgers, governance votes, profile tier/KYC fields, signup terms acceptance, and the `get_proposal_funding_totals()` RPC used by both apps. The client apps use only the publishable/anon key; never put a service-role key in either app's environment.

---

## 2. Environment Variables

Never commit real `.env` or `.env.local` files. Copy the templates below:

### Web (root `.env.local`)

Copy `.env.example` to `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### Mobile (`mobile/.env`)

Copy `mobile/.env.example` to `mobile/.env`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-or-anon-key
```

The web project reads `NEXT_PUBLIC_*`; Expo reads `EXPO_PUBLIC_*`. The `.env` files are ignored by Git; the `.env.example` files are safe templates. Never add private keys or service-role credentials to either template.

---

## 3. Local Run & Verification Commands

### Web (Next.js)

```bash
npm install
npm run dev        # Start http://localhost:3000
npx tsc --noEmit   # TypeScript check
npm run build      # Production build check
```

### Mobile (Expo React Native)

```bash
cd mobile
npm install
npx expo start     # Start Metro; choose iOS, Android, or Web in Expo
npx tsc --noEmit -p tsconfig.json  # TypeScript check
npx expo export --platform web     # Bundle check for Expo Web
npx expo config                    # Inspect app configuration
```

## Local Visual Assets

Artwork is stored in `public/images/` for the web app and `mobile/assets/` for Expo. To regenerate the shared local PNG set on Windows, run from the repository root:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\generate-alliance-art.ps1
```

The script uses local System.Drawing APIs only and writes the stadium hero, member crest, and four acquisition category illustrations to both app asset folders.

### EAS Builds (Android & iOS)

Configured in `mobile/eas.json` and `mobile/app.json`:

```bash
cd mobile
eas build --platform android --profile preview
eas build --platform ios --profile preview
```
