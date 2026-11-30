-- Run once in the Neon SQL editor.
create table if not exists runs (
  run_id uuid primary key default gen_random_uuid(),
  event_id text not null,
  name text not null,
  capacity int not null,
  host_email text not null,
  reminder_gap_min int not null,
  window_min int not null,
  status text not null default 'RUNNING',
  first_email_at timestamptz,
  closes_at timestamptz,
  final_sent_at timestamptz,
  lock_until timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists runs_event_idx on runs (event_id, created_at desc);
create index if not exists runs_status_idx on runs (status);

create table if not exists guests (
  run_id uuid not null references runs(run_id) on delete cascade,
  guest_id text not null,
  name text not null,
  email text not null,
  vip boolean not null default false,
  sheet_order int not null,
  answer text not null default 'NONE',
  plus_ones int not null default 0,
  dietary text[] not null default '{}',
  decided_at timestamptz,
  reminders_sent int not null default 0,
  clarify_sent boolean not null default false,
  invited boolean not null default false,
  last_emailed_at timestamptz,
  final_status text,
  seats int not null default 0,
  primary key (run_id, guest_id)
);

create table if not exists outbound (
  run_id uuid not null references runs(run_id) on delete cascade,
  key text not null,
  kind text not null,
  guest_id text,
  to_email text not null,
  subject text not null,
  body text not null,
  status text not null,
  attempts int not null default 0,
  provider_id text,
  error text,
  updated_at timestamptz not null default now(),
  primary key (run_id, key)
);

create table if not exists inbound (
  id uuid primary key,
  run_id uuid references runs(run_id) on delete cascade,
  guest_id text,
  provider_id text not null unique,
  from_email text not null,
  to_email text not null,
  subject text not null,
  body text not null,
  received_at timestamptz not null,
  processed boolean not null default false,
  note text,
  parsed jsonb
);
create index if not exists inbound_run_idx on inbound (run_id, processed);

create table if not exists audit_log (
  id bigserial primary key,
  run_id uuid references runs(run_id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null,
  detail jsonb not null default '{}'
);

