-- taps v2 — Admin CRM, Subscription Expiry, Audit Logs & Requisites Tax Settings
alter table public.profiles
  add column if not exists first_name text not null default '',
  add column if not exists last_name text not null default '',
  add column if not exists age smallint check (age is null or (age between 14 and 100)),
  add column if not exists city text not null default '',
  add column if not exists experience_years smallint check (experience_years is null or (experience_years between 0 and 60)),
  add column if not exists bio text not null default '',
  add column if not exists instagram_url text not null default '',
  add column if not exists telegram_url text not null default '',
  add column if not exists is_admin boolean not null default false,
  add column if not exists plan_expires_at timestamptz;

alter table public.requisites
  add column if not exists entity_type text not null default 'ip' check (entity_type in ('ip','too','self')),
  add column if not exists tax_regime text not null default 'simplified_3' check (tax_regime in ('simplified_3','self_employed_4','general_ip_10','general_too_20')),
  add column if not exists default_vat text not null default 'none' check (default_vat in ('none','12','16'));

create table if not exists public.admin_audit_logs (
  id              uuid primary key default gen_random_uuid(),
  admin_id        uuid not null references public.profiles(id) on delete cascade,
  admin_name      text not null default '',
  target_user_id  uuid not null references public.profiles(id) on delete cascade,
  target_name     text not null default '',
  action          text not null,
  old_plan        text,
  new_plan        text,
  plan_expires_at timestamptz,
  note            text not null default '',
  created_at      timestamptz not null default now()
);
create index if not exists admin_audit_created_idx on public.admin_audit_logs(created_at desc);

alter table public.admin_audit_logs enable row level security;

drop policy if exists "admin_audit: admin read" on public.admin_audit_logs;
create policy "admin_audit: admin read" on public.admin_audit_logs
  for select using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
  );

grant select on public.admin_audit_logs to authenticated;
