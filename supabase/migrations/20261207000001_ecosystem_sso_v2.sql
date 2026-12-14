-- Stable FLAME PH identity links. Email is a mutable claim, never the durable key.

create table public.ecosystem_identity_links (
  issuer text not null,
  subject uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  verified_email text not null,
  linked_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (issuer, subject),
  unique (issuer, user_id)
);

create table public.ecosystem_identity_conflicts (
  id uuid primary key default gen_random_uuid(),
  issuer text not null,
  subject uuid not null,
  attempted_email text not null,
  current_user_id uuid references auth.users(id) on delete set null,
  reason_code text not null,
  status text not null default 'quarantined' check (status in ('quarantined','resolved_linked','resolved_rejected')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  unique (issuer, subject, status)
);

alter table public.ecosystem_identity_links enable row level security;
alter table public.ecosystem_identity_conflicts enable row level security;
revoke all on public.ecosystem_identity_links from public, anon, authenticated;
revoke all on public.ecosystem_identity_conflicts from public, anon, authenticated;
grant select, insert, update, delete on public.ecosystem_identity_links to service_role;
grant select, insert, update, delete on public.ecosystem_identity_conflicts to service_role;

comment on table public.ecosystem_identity_conflicts is 'Quarantine for collisions; links are never created by matching email alone.';
