-- ════════════════════════════════════════════════════════════════════════════
--  FOX TIRES — migration (run ONCE in Supabase → SQL Editor → Run)
--  Safe to run again: everything uses "if not exists" / "or replace".
--  Does NOT touch your existing items or custom_fields data.
-- ════════════════════════════════════════════════════════════════════════════

-- Company + fee settings (one row)
create table if not exists settings (
  id   text primary key default 'main',
  data jsonb not null default '{}'::jsonb
);

-- Customers and their vehicles
create table if not exists customers (
  id         text primary key,
  name       text not null,
  phone      text,
  email      text,
  address    text,
  notes      text,
  created_at timestamptz default now()
);

create table if not exists vehicles (
  id          text primary key,
  customer_id text references customers(id) on delete cascade,
  year        text,
  make        text,
  model       text,
  vin         text,
  plate       text,
  notes       text,
  created_at  timestamptz default now()
);

-- Quotes, work orders and invoices (lines + totals live in "data")
create table if not exists documents (
  id             text primary key,
  type           text not null,            -- quote | workorder | invoice
  number         text not null,
  status         text not null default 'open',  -- draft/open/paid/void
  customer_id    text,
  vehicle_id     text,
  doc_date       text,
  total          numeric default 0,
  payment_method text,
  data           jsonb not null default '{}'::jsonb,
  created_at     timestamptz default now()
);
create index if not exists documents_type_idx on documents(type, doc_date);

-- Business expenses
create table if not exists expenses (
  id             text primary key,
  exp_date       text not null,
  category       text not null,
  description    text,
  amount         numeric not null default 0,
  payment_method text,
  created_at     timestamptz default now()
);

-- Atomic stock change (used when an invoice is saved / voided)
create or replace function adjust_stock(p_id text, p_delta integer)
returns integer
language sql
as $$
  update items set quantity = coalesce(quantity, 0) + p_delta
  where id = p_id
  returning quantity;
$$;

-- Access rules (same open access your items table already uses)
alter table settings  enable row level security;
alter table customers enable row level security;
alter table vehicles  enable row level security;
alter table documents enable row level security;
alter table expenses  enable row level security;

drop policy if exists "Allow all" on settings;
drop policy if exists "Allow all" on customers;
drop policy if exists "Allow all" on vehicles;
drop policy if exists "Allow all" on documents;
drop policy if exists "Allow all" on expenses;

create policy "Allow all" on settings  for all using (true) with check (true);
create policy "Allow all" on customers for all using (true) with check (true);
create policy "Allow all" on vehicles  for all using (true) with check (true);
create policy "Allow all" on documents for all using (true) with check (true);
create policy "Allow all" on expenses  for all using (true) with check (true);
