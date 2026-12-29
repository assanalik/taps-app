-- =============================================================================
-- taps v2 — Initial Supabase schema
-- Profiles (Telegram ID / Google / Email), requisites, portfolio cases, CRM deals,
-- marketplace orders + applications, deal-linked reviews, standard approvals.
-- Row Level Security on every table. Run once in Supabase SQL Editor
-- (or `supabase db push`).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. PROFILES (private row; public fields exposed via view public_profiles)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id                  uuid primary key references auth.users(id) on delete cascade,
  telegram_id         bigint unique,
  telegram_username   text,
  email               text,
  display_name        text not null default '',
  spec                text not null default '',
  slug                text unique check (slug ~ '^[a-zA-Z0-9_-]{2,40}$'),
  role                text not null default 'freelancer' check (role in ('freelancer','agency','client')),
  plan                text not null default 'free' check (plan in ('free','basic','pro','business')),
  avatar_url          text,
  attested            boolean not null default false,
  attest_score        text,
  attest_niche        text,
  lang                text not null default 'ru' check (lang in ('ru','kk','en')),
  terms_version       text,
  consent_accepted_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles: owner read" on public.profiles;
create policy "profiles: owner read" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles: owner update" on public.profiles;
create policy "profiles: owner update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Users cannot grant themselves a paid plan or change their Telegram ID.
create or replace function public.protect_profile_fields()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    new.id          := old.id;
    new.plan        := old.plan;
    new.telegram_id := old.telegram_id;
    new.created_at  := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Safe public view for #pro/<slug> pages (no email, no Telegram ID).
create or replace view public.public_profiles as
  select id, display_name, spec, slug, role, avatar_url, attested, attest_score, created_at
  from public.profiles
  where slug is not null;

grant select on public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. REQUISITES (IIN/BIN, IBAN — strictly private)
-- ---------------------------------------------------------------------------
create table if not exists public.requisites (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  sup_name   text not null default '',
  sup_addr   text not null default '',
  sup_bin    text not null default '' check (sup_bin = '' or sup_bin ~ '^\d{12}$'),
  sup_kbe    text not null default '17',
  sup_iban   text not null default '',
  sup_bank   text not null default '',
  sup_bik    text not null default '',
  sup_signer text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.requisites enable row level security;

drop policy if exists "requisites: owner all" on public.requisites;
create policy "requisites: owner all" on public.requisites
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 3. AUTO-CREATE PROFILE ON SIGN-UP (Telegram via Edge Function, Google, Email)
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, telegram_id, telegram_username, display_name, avatar_url, slug)
  values (
    new.id,
    case when new.email like '%@telegram.taps.asia' then null else new.email end,
    nullif(meta->>'telegram_id', '')::bigint,
    meta->>'telegram_username',
    coalesce(meta->>'full_name', meta->>'name', split_part(coalesce(new.email, ''), '@', 1), ''),
    coalesce(meta->>'avatar_url', meta->>'picture'),
    'u' || substr(replace(new.id::text, '-', ''), 1, 10)
  )
  on conflict (id) do nothing;

  insert into public.requisites (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 4. PORTFOLIO CASES (public read, owner write)
-- ---------------------------------------------------------------------------
create table if not exists public.cases (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  category    text not null default 'design',
  title       text not null,
  client      text not null default '',
  metric      text not null default '',
  description text not null default '',
  verified    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists cases_user_idx on public.cases(user_id);

alter table public.cases enable row level security;

drop policy if exists "cases: public read" on public.cases;
create policy "cases: public read" on public.cases for select using (true);

drop policy if exists "cases: owner write" on public.cases;
create policy "cases: owner write" on public.cases
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id and verified = false);

-- ---------------------------------------------------------------------------
-- 5. CRM DEALS (strictly private)
-- ---------------------------------------------------------------------------
create table if not exists public.deals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  type          text not null default 'oneoff' check (type in ('retainer','oneoff')),
  num           text not null default '',
  deal_date     date not null default current_date,
  next_pay_date date,
  client        text not null,
  client_bin    text not null default '',
  client_addr   text not null default '',
  service       text not null default '',
  amount        numeric(14,2) not null default 0 check (amount >= 0),
  status        text not null default 'pending' check (status in ('pending','due_soon','paid')),
  revisions     text not null default '',
  tg_handle     text not null default '',
  client_email  text not null default '',
  created_at    timestamptz not null default now()
);
create index if not exists deals_user_idx on public.deals(user_id);

alter table public.deals enable row level security;

drop policy if exists "deals: owner all" on public.deals;
create policy "deals: owner all" on public.deals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 6. MARKETPLACE ORDERS + APPLICATIONS (0% commission, direct contact)
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.profiles(id) on delete cascade,
  section           text not null default 'order' check (section in ('vacancy','order','specialist','coproject')),
  category          text not null default 'design',
  title             text not null,
  budget            text not null default '',
  city              text not null default 'Алматы',
  format            text not null default 'Удалённо',
  in_scope          text not null default '',
  out_of_scope      text not null default '',
  attested_required boolean not null default false,
  status            text not null default 'open' check (status in ('open','closed')),
  created_at        timestamptz not null default now()
);
create index if not exists orders_status_idx on public.orders(status, created_at desc);

alter table public.orders enable row level security;

drop policy if exists "orders: read open or own" on public.orders;
create policy "orders: read open or own" on public.orders
  for select using (status = 'open' or auth.uid() = owner_id);

drop policy if exists "orders: owner insert" on public.orders;
create policy "orders: owner insert" on public.orders
  for insert with check (auth.uid() = owner_id);

drop policy if exists "orders: owner update" on public.orders;
create policy "orders: owner update" on public.orders
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "orders: owner delete" on public.orders;
create policy "orders: owner delete" on public.orders
  for delete using (auth.uid() = owner_id);

create table if not exists public.order_applications (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  message      text not null default '',
  created_at   timestamptz not null default now(),
  unique (order_id, applicant_id)
);

alter table public.order_applications enable row level security;

drop policy if exists "applications: applicant insert" on public.order_applications;
create policy "applications: applicant insert" on public.order_applications
  for insert with check (auth.uid() = applicant_id);

drop policy if exists "applications: applicant or owner read" on public.order_applications;
create policy "applications: applicant or owner read" on public.order_applications
  for select using (
    auth.uid() = applicant_id
    or exists (select 1 from public.orders o where o.id = order_id and o.owner_id = auth.uid())
  );

-- ---------------------------------------------------------------------------
-- 7. REVIEWS (public read; subject may only write an official reply)
-- ---------------------------------------------------------------------------
create table if not exists public.reviews (
  id                 uuid primary key default gen_random_uuid(),
  author_id          uuid not null references public.profiles(id) on delete cascade,
  author_name        text not null default '',
  subject_profile_id uuid references public.profiles(id) on delete set null,
  subject_name       text not null default '',
  target             text not null default 'executor' check (target in ('executor','client')),
  stars              smallint not null check (stars between 1 and 5),
  deal_ref           text not null default '',
  tag                text not null default '',
  text               text not null check (char_length(text) between 3 and 2000),
  reply              text not null default '',
  created_at         timestamptz not null default now()
);
create index if not exists reviews_subject_idx on public.reviews(subject_profile_id);

alter table public.reviews enable row level security;

drop policy if exists "reviews: public read" on public.reviews;
create policy "reviews: public read" on public.reviews for select using (true);

drop policy if exists "reviews: author insert" on public.reviews;
create policy "reviews: author insert" on public.reviews
  for insert with check (auth.uid() = author_id and subject_profile_id is distinct from auth.uid());

drop policy if exists "reviews: author or subject update" on public.reviews;
create policy "reviews: author or subject update" on public.reviews
  for update using (auth.uid() = author_id or auth.uid() = subject_profile_id);

create or replace function public.reviews_guard()
returns trigger language plpgsql as $$
begin
  -- service_role / SQL editor: full access
  if coalesce(auth.role(), '') <> 'authenticated' then
    return new;
  end if;
  -- author: may edit own review, but never the official reply
  if auth.uid() = old.author_id then
    new.reply := old.reply;
    new.author_id := old.author_id;
    new.created_at := old.created_at;
    return new;
  end if;
  -- subject: only the reply field may change
  new.author_id          := old.author_id;
  new.author_name        := old.author_name;
  new.subject_profile_id := old.subject_profile_id;
  new.subject_name       := old.subject_name;
  new.target             := old.target;
  new.stars              := old.stars;
  new.deal_ref           := old.deal_ref;
  new.tag                := old.tag;
  new.text               := old.text;
  new.created_at         := old.created_at;
  return new;
end $$;

drop trigger if exists trg_reviews_guard on public.reviews;
create trigger trg_reviews_guard before update on public.reviews
  for each row execute function public.reviews_guard();

-- ---------------------------------------------------------------------------
-- 8. STANDARD APPROVALS (client clicks «Согласен со стандартом»)
-- ---------------------------------------------------------------------------
create table if not exists public.standard_approvals (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  standard_id text not null,
  title       text not null default '',
  client_name text not null default '',
  approved_at timestamptz not null default now()
);

alter table public.standard_approvals enable row level security;

drop policy if exists "approvals: anyone insert" on public.standard_approvals;
create policy "approvals: anyone insert" on public.standard_approvals
  for insert with check (owner_id is not null);

drop policy if exists "approvals: owner read" on public.standard_approvals;
create policy "approvals: owner read" on public.standard_approvals
  for select using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- 9. STORAGE: public avatars bucket (each user writes only into own folder)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars: public read" on storage.objects;
create policy "avatars: public read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars: owner write" on storage.objects;
create policy "avatars: owner write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: owner update" on storage.objects;
create policy "avatars: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: owner delete" on storage.objects;
create policy "avatars: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
