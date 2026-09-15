-- Deflection (RDR / early alerts), refund payouts, and the RDR rule registry.
--
-- A deflected dispute is resolved by the card network before anyone can work
-- it, so it joins the EXCLUDED side of the LOCKED win-rate definition alongside
-- 'Open' — no existing case changes bucket, and every published win rate is
-- unaffected. The processor's own dashboard counts an auto-refund as resolved
-- against the merchant, which is why case_windowed now also exposes a
-- processor-view denominator to reconcile against their screen.

alter type outcome add value 'Deflected - auto-refund';

-- When the dispute notification landed. Anchors the monthly intake cohort and
-- the "received today" counters; distinct from submitted_at and decision_at.
alter table cases add column received_at timestamptz;
create index cases_received_idx on cases (received_at);

-- ---------------------------------------------------------------------------
-- RDR rules — the standing configuration that decides which disputes are
-- bought off automatically and which ones the team gets to fight.
-- ---------------------------------------------------------------------------
create type rule_status as enum ('active', 'paused', 'draft');

create table rdr_rules (
  id           text primary key,
  name         text not null,
  processor    processor not null,
  -- Scope. NULL / empty array means "no restriction on this dimension".
  stores       uuid[],          -- references stores(id)
  case_types   case_type[],
  min_amount   numeric(10,2),
  max_amount   numeric(10,2),
  fee_per_fire numeric(10,2) not null default 30,
  monthly_cap  integer,         -- stop firing after N deflections in a month
  status       rule_status not null default 'draft',
  priority     integer not null default 100,  -- lower fires first
  note         text,
  created_by   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- RDR and CDRN are card-network programmes; PayPal disputes never touch them.
alter table rdr_rules add constraint rdr_rules_card_networks_only
  check (processor <> 'PayPal');

-- ---------------------------------------------------------------------------
-- Deflections — one row per RDR firing or early alert.
-- ---------------------------------------------------------------------------
create type deflection_channel as enum ('RDR', 'Alert');

create table deflections (
  id          uuid primary key default gen_random_uuid(),
  case_id     uuid not null references cases(id) on delete cascade,
  channel     deflection_channel not null,
  rule_id     text references rdr_rules(id),   -- RDR only; an alert has no rule
  alerted_at  timestamptz not null,
  refunded_at timestamptz,
  fee         numeric(10,2) not null default 0,
  -- Alerts only: refunded inside the window. FALSE means the window expired,
  -- the dispute became a real chargeback and was fought like any other case —
  -- with the fee already paid. That is what makes a missed alert expensive.
  actioned    boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (case_id)
);

create index deflections_rule_idx on deflections (rule_id);
create index deflections_alerted_idx on deflections (alerted_at);

alter table deflections add constraint deflections_rule_only_for_rdr
  check ((channel = 'RDR') or (rule_id is null));

-- ---------------------------------------------------------------------------
-- Refund payouts — what the offer ladder actually commits us to paying.
-- The gap between requested_at and paid_at is the Refund Queue.
-- ---------------------------------------------------------------------------
create type refund_kind as enum ('partial', 'full');

create table refund_requests (
  id           uuid primary key default gen_random_uuid(),
  case_id      uuid not null references cases(id) on delete cascade,
  kind         refund_kind not null,
  amount       numeric(10,2) not null,
  percent      integer,          -- ladder rung for a partial (30/35/40/50/60)
  requested_at timestamptz not null default now(),
  requested_by uuid references agents(id),
  paid_at      timestamptz,      -- null = still awaiting payout
  unique (case_id)
);

create index refund_requests_pending_idx on refund_requests (paid_at)
  where paid_at is null;

-- ---------------------------------------------------------------------------
-- Rebuild the windowed view: the locked buckets are unchanged, with the
-- processor's view added beside them.
-- ---------------------------------------------------------------------------
drop view case_windowed;

create view case_windowed as
select
  c.*,
  case when c.processor = 'PayPal' then 30 else 60 end as window_days,
  (c.decision_at is not null
    and c.decision_at <= current_date
    and current_date - c.decision_at <=
        case when c.processor = 'PayPal' then 30 else 60 end) as in_window,
  case
    when c.outcome in ('Won','Cancelled','Offer accepted','Refunded - customer retracted') then 'Win'
    when c.outcome in ('Lost','Full refund - gave up') then 'Loss'
    else 'Excluded'
  end as win_bucket,
  -- Counted by the processor's dashboard but never by the KPI: the team never
  -- got to fight these, so they can be neither won nor lost.
  (c.outcome = 'Deflected - auto-refund') as deflected
from cases c;
