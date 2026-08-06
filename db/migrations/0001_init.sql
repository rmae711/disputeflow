-- DisputeFlow schema (Supabase / Postgres).
-- One row per dispute case = the Win Rate Tracker "Case Log". The app computes
-- every KPI from these rows; agents log facts, the system derives metrics.

create type processor as enum ('PayPal', 'Whop', 'Shopify');
create type case_type as enum ('INAD', 'INR', 'CNP', 'Unauthorized', 'Subscription', 'Other');
create type dispute_level as enum ('Inquiry', 'Claim', 'Chargeback');

-- Outcomes grouped by the LOCKED win-rate definition:
--   WIN     : Won, Cancelled, Offer accepted, Refunded - customer retracted
--   LOSS    : Lost, Full refund - gave up
--   EXCLUDED: Open, Refund - genuine cancellation, Refunded - returned merchandise
create type outcome as enum (
  'Won', 'Cancelled', 'Offer accepted', 'Refunded - customer retracted',
  'Lost', 'Full refund - gave up',
  'Open', 'Refund - genuine cancellation', 'Refunded - returned merchandise'
);

create table stores (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  processor   processor not null,
  former_name text,          -- e.g. Leon Boutique was Fjorden Mode (rebranded 2026-04-16)
  rebranded_on date
);

create table agents (
  id     uuid primary key default gen_random_uuid(),
  name   text not null unique,
  active boolean not null default true
);

create table cases (
  id             uuid primary key default gen_random_uuid(),
  customer_email text not null,          -- identifier across all stores (reconciliation join key)
  case_ref       text,                   -- tiebreak on reconciliation
  submitted_at   timestamptz,            -- full timestamp → cases/hour throughput
  decision_at    date,                   -- anchors the rolling win-rate window
  store_id       uuid references stores(id),
  agent_id       uuid references agents(id),
  processor      processor not null,
  outcome        outcome not null default 'Open',
  amount         numeric(10,2) not null default 0,
  case_type      case_type not null default 'Other',
  level          dispute_level not null default 'Inquiry',
  first_notification_email boolean not null default false,
  deadline       timestamptz,            -- submission deadline (Submission Rate KPI)
  notes          text,
  -- processor-truth fields, populated by the weekly reconciliation sync:
  processor_outcome outcome,
  reconciled_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index cases_processor_decision_idx on cases (processor, decision_at);
create index cases_agent_idx on cases (agent_id);
create index cases_email_idx on cases (customer_email);

-- Rolling window: PayPal 30 days, Whop/Shopify 60 days, anchored on decision_at.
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
  end as win_bucket
from cases c;
