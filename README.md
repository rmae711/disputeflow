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

1. ✅ **Agent KPI tab + manager rollup** (phase 1)
2. ✅ **Reconciliation + accuracy KPI** (phase 2) — match agent-logged cases
   against processor truth (join on customer email, tiebreak on case ref).
   Processor data is authoritative for outcomes; the agent log owns handling
   metadata. Surfaces outcome flips, phantoms, and coverage gaps; scores each
   agent's log accuracy — the thing that makes a self-reported win rate
   trustworthy. See `src/lib/reconcile.ts` and `/manager/reconciliation`.
3. ✅ **Response + evidence-PDF generator** (phase 3) — INR first (most
   mechanical). Generates the ≤2,000-char representment text from the live case
   record (proof-of-delivery lead, buyer receipt confirmation when present) and
   a downloadable evidence PDF (`pdf-lib`). Missing fields render as visible
   gaps (`[TRACKING — MISSING]`); mandatory human-review gate before submit.
   See `src/lib/generate.ts`, `src/lib/evidencePdf.ts`, `/agent/rebuttals`,
   `/agent/evidence`, and `GET /api/evidence/[id]`.

### Phase 3 notes

- The generator **never invents evidence** — absent fields become explicit
  `[FIELD — MISSING]` gaps in both the text and the PDF.
- Output is a **draft**; the UI disables submit until the agent confirms review.

### Phase 4 — Unauthorized generator

Second supported type. Unauthorized is Seller-Protection covered, so the
representment leads with **gateway authentication data** (Payment ID, Auth Key,
account status, AVS/address match) and backs it with **Klaviyo email-open
timestamps** proving the account holder engaged after purchase. Same ≤2,000-char
cap, gap-marking, evidence-PDF and human-review gate as INR.

`src/lib/generate.ts` now dispatches by case type via `generateResponse(c)`
(`GENERATABLE_TYPES = INR, Unauthorized`); the Rebuttals page, evidence PDF and
`/api/evidence/[id]` all handle both. Next types to add: INR→INAD claim-switch,
CNP.

### Accuracy KPI (phase 2)

Composite per agent, over in-window reconciled cases:

- **Outcome agreement** (weight 0.55) — logged outcome in the same Win/Loss
  bucket the processor recorded. The trust-critical, gameable field.
- **Existence** (0.25) — logged cases the processor actually has a record of;
  the rest are *phantoms*.
- **Field match** (0.20) — amount / store / decision-date agreement.

Coverage (processor records the agent never logged) is reported at the
team/global level on the Reconciliation page — it can't be attributed to one
agent.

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
