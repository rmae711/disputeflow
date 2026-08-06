# DisputeFlow

Dispute &amp; Compliance operations platform for **AB Solutions** — replaces the
Win Rate Tracker spreadsheet with a live Agent + Manager application.

Next.js (App Router) · TypeScript · Tailwind · navy/gold house style · deploys on Vercel.

## What's built (phase 1 — Agent KPI + manager rollup)

The first agreed build step: capture outcomes on cases and compute every KPI
from them, so the Operations performance strip stops reading 0.

- **Locked win-rate engine** (`src/lib/winrate.ts`) — the agreed definition,
  do not edit the categories:
  - **Win** = Won · Cancelled · Offer accepted · Refunded – customer retracted
  - **Loss** = Lost · Full refund – gave up
  - **Excluded** = Open · Refund – genuine cancellation · Refunded – returned merchandise
  - Rolling window anchored on **decision date**: PayPal 30d, Whop/Shopify 60d.
  - Refund-inclusive rate **and** hard win rate (`Won ÷ (Won+Lost)`), always paired.
- **KPI rollups** (`src/lib/kpi.ts`) — per-agent KPIs, manager rollup, pipeline
  counts, and the Operations performance strip.
- **Agent view** — My Queue, My Stats (live KPIs), Submitted, Deadlines (+ stubs
  for Evidence, Cheat Sheet, Rebuttals, Passed).
- **Manager view** — Operations (pipeline + performance strip + win rate by
  processor), Agents rollup, Open, Overdue, Closed, Stores (+ stubs for the rest).
- **Seed data** (`src/lib/data.ts`) — deterministic, anchored to today, and tuned
  to reproduce the tracker's validation baseline: **PayPal 63.9%** (85/133).
- **Schema** (`db/migrations/0001_init.sql`) — Supabase/Postgres, ready to
  replace the in-memory seed.

## Build roadmap

1. ✅ **Agent KPI tab + manager rollup** (this scaffold)
2. ⬜ **Reconciliation + accuracy KPI** — match agent-logged cases against
   processor truth (join on customer email, tiebreak on case ref); accuracy
   becomes its own KPI.
3. ⬜ **Response + evidence-PDF generator** — start with INR (most mechanical);
   produce the ≤2,000-char response and a downloadable evidence PDF saved onto
   the case.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run typecheck
```

The seed data means every view renders real numbers with no database attached.
To go live, point the data layer at Supabase using `db/migrations/0001_init.sql`.

---

_Created by Rudgie Mae Manicad · Dispute &amp; Compliance Manager_
