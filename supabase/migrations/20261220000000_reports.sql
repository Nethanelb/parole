-- Problem reports from the phone (S23b): the phone sends each report sealed with the report
-- public key; only the `reports-read` edge function (which holds the private key) opens them.
-- Row-level security is on with no policies: the anon and authenticated roles can neither read
-- nor write. Only the edge functions, with the service role, touch this table.
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  -- The phone's id for the report: sending the same report twice stores it once.
  uid uuid not null unique,
  kind text not null check (kind in ('problem', 'week')),
  -- When the parent saved it on the phone.
  saved_at timestamptz not null,
  received_at timestamptz not null default now(),
  app_version text not null default '' check (length(app_version) <= 40),
  sealed text not null check (sealed like 'PAROLE1.%' and length(sealed) <= 200000),
  -- Set when Claude or a parent has read it (`pnpm reports --done`).
  read_at timestamptz
);

create index if not exists reports_received_at on public.reports (received_at);

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
