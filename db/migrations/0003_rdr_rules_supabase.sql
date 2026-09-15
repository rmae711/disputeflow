-- APPLIED to the live "Dispute Flow" Supabase project (cqsypesmuzrzgjrsmved)
-- on 2026-09-15 as migration `create_rdr_rules`. Recorded here verbatim so the
-- change is version-controlled; it is written against that project's live
-- schema, not against 0001/0002 in this repo.
--
-- Portable: drop it into the consuming app's supabase/migrations/ directory.
--
-- Conventions followed from that database: text columns rather than enums,
-- lowercase processor slugs matching stores.processors, the shared
-- public.set_updated_at() trigger, and the manager/admin RLS gate used by
-- public.stores and public.app_settings.
--
-- Additive: creates one new table and touches nothing that already exists.

create table if not exists public.rdr_rules (
  id           text primary key,
  name         text not null,
  -- RDR and CDRN are card-network programmes, so a PayPal rule cannot exist.
  processor    text not null check (processor in ('whop', 'shopify_payments')),

  -- Scope. NULL means "no restriction on this dimension".
  -- Store IDs rather than names: this operation renames brands (Fjorden Mode
  -- became Leon Boutique) and a rule must not silently stop matching.
  store_ids    uuid[],
  case_types   text[],
  min_amount   numeric(10,2),
  max_amount   numeric(10,2),
  check (min_amount is null or max_amount is null or min_amount <= max_amount),

  fee_per_fire numeric(10,2) not null default 30,
  monthly_cap  integer,
  status       text not null default 'draft' check (status in ('active','paused','draft')),
  priority     integer not null default 100,   -- lower fires first
  note         text,
  created_by   uuid references public.profiles(user_id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists rdr_rules_active_idx
  on public.rdr_rules (processor, priority) where status = 'active';

drop trigger if exists rdr_rules_set_updated_at on public.rdr_rules;
create trigger rdr_rules_set_updated_at
  before update on public.rdr_rules
  for each row execute function public.set_updated_at();

alter table public.rdr_rules enable row level security;

drop policy if exists rdr_rules_select on public.rdr_rules;
create policy rdr_rules_select on public.rdr_rules for select
  using (exists (select 1 from public.profiles
                 where profiles.user_id = auth.uid()
                   and profiles.role = any (array['manager','admin'])));

drop policy if exists rdr_rules_insert on public.rdr_rules;
create policy rdr_rules_insert on public.rdr_rules for insert
  with check (exists (select 1 from public.profiles
                      where profiles.user_id = auth.uid()
                        and profiles.role = any (array['manager','admin'])));

drop policy if exists rdr_rules_update on public.rdr_rules;
create policy rdr_rules_update on public.rdr_rules for update
  using (exists (select 1 from public.profiles
                 where profiles.user_id = auth.uid()
                   and profiles.role = any (array['manager','admin'])));

drop policy if exists rdr_rules_delete on public.rdr_rules;
create policy rdr_rules_delete on public.rdr_rules for delete
  using (exists (select 1 from public.profiles
                 where profiles.user_id = auth.uid()
                   and profiles.role = any (array['manager','admin'])));

-- Seed. Scoped to real stores by name lookup so it is safe to re-run and
-- carries no hardcoded IDs.
insert into public.rdr_rules
  (id, name, processor, store_ids, case_types, min_amount, max_amount,
   fee_per_fire, monthly_cap, status, priority, note)
values
  ('RDR-LOW-VALUE', 'Low-value auto-resolve', 'whop', null, null, null, 60, 30, null, 'active', 10,
   'Fighting a low-value dispute costs more in handling time than the order is worth.'),
  ('RDR-INAD-MID', 'INAD under 120', 'whop', null, array['INAD'], null, 120, 30, null, 'active', 20,
   'INAD carries no Seller Protection and usually ends in a partial refund anyway.'),
  ('RDR-CNP', 'CNP quick close', 'shopify_payments', null, array['CNP'], null, 150, 30, null, 'active', 10,
   'Only where a refund was genuinely promised — check the thread before widening this.'),
  ('RDR-ELLE-ZURICH', 'Elle Zurich containment', 'whop',
   (select array_agg(id) from public.stores where name = 'Elle Zurich'),
   null, null, 90, 30, 25, 'active', 5,
   'Dispute-rate containment while the store sits in the yellow band.'),
  ('RDR-UNAUTH', 'Unauthorized blanket', 'whop', null, array['Unauthorized'], null, 250, 30, null, 'paused', 30,
   'Paused — Unauthorized is Seller-Protection covered and we win it on gateway data plus Klaviyo opens. Auto-refunding it was giving away winnable cases.')
on conflict (id) do nothing;
