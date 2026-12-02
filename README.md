# Legendary Alliance

Pan-African Football Promotional Club, Governance & Asset Acquisition Syndicate — shared **Next.js (Web)**, **Expo React Native (Mobile)**, and **Supabase** monorepo.

## Architecture

- `src/` — Next.js 14 App Router web application + shared domain/Supabase helpers (`src/lib/`).
- `mobile/` — Expo SDK 52 React Native application sharing `src/lib/*` via Metro (`mobile/metro.config.js`).
- `supabase/` — PostgreSQL schema (`supabase/schema.sql`) and incremental SQL migrations (`supabase/migrations/`).

---

## 1. Supabase Setup

1. Create a Supabase project and open the **SQL Editor**.
2. For a fresh project, run `supabase/schema.sql`.
   For an existing project, run the migrations in `supabase/migrations/` in chronological order:
   - `20261202000000_rls_signup_trigger_and_capital_pledges.sql` (strict RLS, `auth.users` signup trigger, `capital_pledges`)
   - `20261202010000_proposal_votes_abstain.sql` (`abstain` vote support + `get_proposal_funding_totals()` RPC)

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
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

---

## 3. Local Run & Verification Commands

### Web (Next.js)

```bash
npm install
npm run dev        # Start http://localhost:3000
npx tsc --noEmit   # TypeScript verification
npm run build      # Production build check
```

### Mobile (Expo React Native)

```bash
cd mobile
npm install
npx expo start     # Start Expo Metro bundler (iOS / Android / Web)
npx tsc --noEmit -p tsconfig.json
npx expo config    # Verify Android & iOS Expo configuration
```

### EAS Builds (Android & iOS)

Configured in `mobile/eas.json` and `mobile/app.json`:

```bash
cd mobile
eas build --platform android --profile preview
eas build --platform ios --profile preview
```
