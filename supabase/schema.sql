-- ============================================================================
-- AshtarLions — Dedicated Schema ("ashtar_lions") & Row Level Security (RLS)
-- Keeps the database cleanly separated from any existing tables in "public".
-- ============================================================================

-- 0. Dedicated schema & permissions
create schema if not exists ashtar_lions;

grant usage on schema ashtar_lions to anon, authenticated, service_role;

-- 1. Profiles table (linked to Supabase Auth users)
create table if not exists ashtar_lions.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  username text not null unique check (username = lower(trim(username)) and char_length(username) >= 3),
  role text not null default 'member' check (role in ('super_admin', 'member')),
  can_view_shared_expenses boolean not null default false,
  can_view_shared_contributions boolean not null default false,
  created_at timestamptz not null default now()
);

alter table ashtar_lions.profiles
  add column if not exists can_view_shared_expenses boolean not null default false;
alter table ashtar_lions.profiles
  add column if not exists can_view_shared_contributions boolean not null default false;

-- 2. Annual Events table (Super Admin controls dates & which single event is active)
create table if not exists ashtar_lions.annual_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 2),
  event_year integer not null check (event_year between 2000 and 2100),
  start_date date,
  end_date date,
  description text default '',
  status text not null default 'closed' check (status in ('active', 'closed')),
  created_by uuid references ashtar_lions.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint chk_al_event_dates check (end_date is null or start_date is null or end_date >= start_date)
);

alter table ashtar_lions.annual_events add column if not exists start_date date;
alter table ashtar_lions.annual_events add column if not exists end_date date;

create unique index if not exists idx_al_single_active_event
  on ashtar_lions.annual_events ((true))
  where status = 'active';

-- 3. Contributions table (ONLY Admin-approved / recorded payments live here)
create table if not exists ashtar_lions.contributions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references ashtar_lions.annual_events(id) on delete cascade,
  user_id uuid not null references ashtar_lions.profiles(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  contributor_name text not null default '',
  payment_mode text not null default 'UPI' check (payment_mode in ('Cash', 'UPI', 'Bank Transfer', 'Other')),
  transaction_ref text not null default '',
  approval_status text not null default 'approved' check (approval_status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references ashtar_lions.profiles(id) on delete set null,
  reviewed_at timestamptz,
  note text default '',
  contributed_on date not null default current_date,
  created_at timestamptz not null default now()
);

alter table ashtar_lions.contributions add column if not exists transaction_ref text not null default '';
alter table ashtar_lions.contributions add column if not exists approval_status text not null default 'approved';
alter table ashtar_lions.contributions add column if not exists reviewed_by uuid references ashtar_lions.profiles(id) on delete set null;
alter table ashtar_lions.contributions add column if not exists reviewed_at timestamptz;

-- 4. Payment Requests table (Pending / Rejected QR submissions BEFORE Admin approval)
-- A payment is ONLY recorded in ashtar_lions.contributions after Super Admin approves it.
create table if not exists ashtar_lions.payment_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references ashtar_lions.annual_events(id) on delete cascade,
  user_id uuid not null references ashtar_lions.profiles(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  contributor_name text not null default '',
  payment_mode text not null default 'UPI' check (payment_mode in ('Cash', 'UPI', 'Bank Transfer', 'Other')),
  transaction_ref text not null default '',
  note text default '',
  paid_on date not null default current_date,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  contribution_id uuid references ashtar_lions.contributions(id) on delete set null,
  reviewed_by uuid references ashtar_lions.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 5. Expenses table
create table if not exists ashtar_lions.expenses (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references ashtar_lions.annual_events(id) on delete cascade,
  user_id uuid not null references ashtar_lions.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 1),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null default 'General',
  spent_by text not null default '',
  note text default '',
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);

-- Grants on tables inside ashtar_lions schema (RLS controls actual row access)
grant select, insert, update, delete on all tables in schema ashtar_lions to authenticated, service_role;

-- Indexes for fast event + user queries
create index if not exists idx_al_annual_events_year on ashtar_lions.annual_events (event_year desc, created_at desc);
create index if not exists idx_al_contributions_event_user on ashtar_lions.contributions (event_id, user_id, contributed_on desc);
create index if not exists idx_al_payment_requests_event_user on ashtar_lions.payment_requests (event_id, user_id, paid_on desc);
create index if not exists idx_al_expenses_event_user on ashtar_lions.expenses (event_id, user_id, spent_on desc);

-- ============================================================================
-- Helper Functions & Triggers
-- ============================================================================

create or replace function ashtar_lions.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ashtar_lions, public
as $$
  select exists (
    select 1
    from ashtar_lions.profiles
    where id = auth.uid()
      and role = 'super_admin'
  );
$$;

grant execute on function ashtar_lions.is_super_admin() to authenticated;

create or replace function ashtar_lions.can_view_shared_expenses()
returns boolean
language sql
stable
security definer
set search_path = ashtar_lions, public
as $$
  select exists (
    select 1
    from ashtar_lions.profiles
    where id = auth.uid()
      and can_view_shared_expenses = true
  );
$$;

grant execute on function ashtar_lions.can_view_shared_expenses() to authenticated;

create or replace function ashtar_lions.can_view_shared_contributions()
returns boolean
language sql
stable
security definer
set search_path = ashtar_lions, public
as $$
  select exists (
    select 1
    from ashtar_lions.profiles
    where id = auth.uid()
      and can_view_shared_contributions = true
  );
$$;

grant execute on function ashtar_lions.can_view_shared_contributions() to authenticated;

create or replace function ashtar_lions.member_can_view_event(target_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ashtar_lions, public
as $$
  select exists (
    select 1 from ashtar_lions.contributions c
    where c.event_id = target_event_id
      and (c.user_id = auth.uid() or ashtar_lions.can_view_shared_contributions())
  )
  or exists (
    select 1 from ashtar_lions.expenses x
    where x.event_id = target_event_id
      and (x.user_id = auth.uid() or ashtar_lions.can_view_shared_expenses())
  )
  or exists (
    select 1 from ashtar_lions.payment_requests r
    where r.event_id = target_event_id
      and r.user_id = auth.uid()
  );
$$;

grant execute on function ashtar_lions.member_can_view_event(uuid) to authenticated;

create or replace function ashtar_lions.has_any_active_event()
returns boolean
language sql
stable
security definer
set search_path = ashtar_lions, public
as $$
  select exists (
    select 1 from ashtar_lions.annual_events where status = 'active'
  );
$$;

grant execute on function ashtar_lions.has_any_active_event() to authenticated;

create or replace function ashtar_lions.get_member_display_names()
returns table (id uuid, name text)
language plpgsql
stable
security definer
set search_path = ashtar_lions, public
as $$
begin
  if not (ashtar_lions.is_super_admin() or ashtar_lions.can_view_shared_contributions()) then
    raise exception 'Access denied.';
  end if;

  return query
  select p.id, p.name
  from ashtar_lions.profiles p;
end;
$$;

grant execute on function ashtar_lions.get_member_display_names() to authenticated;

create or replace function ashtar_lions.ensure_oauth_profile()
returns ashtar_lions.profiles
language plpgsql
security definer
set search_path = ashtar_lions, auth, public
as $$
declare
  current_uid uuid;
  existing_profile ashtar_lions.profiles;
  auth_email text;
  auth_meta jsonb;
  resolved_name text;
  base_username text;
  candidate_username text;
  suffix integer := 1;
  assigned_role text;
begin
  current_uid := auth.uid();
  if current_uid is null then
    raise exception 'Authentication required.';
  end if;

  select * into existing_profile
  from ashtar_lions.profiles
  where id = current_uid;

  if found then
    return existing_profile;
  end if;

  select u.email, u.raw_user_meta_data
  into auth_email, auth_meta
  from auth.users u
  where u.id = current_uid;

  resolved_name := coalesce(
    nullif(trim(auth_meta ->> 'full_name'), ''),
    nullif(trim(auth_meta ->> 'name'), ''),
    nullif(split_part(coalesce(auth_email, ''), '@', 1), ''),
    'Member'
  );

  base_username := lower(regexp_replace(split_part(coalesce(auth_email, 'member'), '@', 1), '[^a-z0-9._-]', '', 'g'));
  if char_length(base_username) < 3 then
    base_username := 'member_' || substr(replace(current_uid::text, '-', ''), 1, 6);
  end if;
  base_username := left(base_username, 20);
  candidate_username := base_username;

  while exists (select 1 from ashtar_lions.profiles where username = candidate_username) loop
    suffix := suffix + 1;
    candidate_username := left(base_username, 18) || '_' || suffix::text;
  end loop;

  if not exists (select 1 from ashtar_lions.profiles where role = 'super_admin') then
    assigned_role := 'super_admin';
  else
    assigned_role := 'member';
  end if;

  insert into ashtar_lions.profiles (id, name, username, role)
  values (current_uid, resolved_name, candidate_username, assigned_role)
  returning * into existing_profile;

  return existing_profile;
end;
$$;

grant execute on function ashtar_lions.ensure_oauth_profile() to authenticated;

create or replace function ashtar_lions.set_active_event(target_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ashtar_lions, public
as $$
begin
  if not ashtar_lions.is_super_admin() then
    raise exception 'Only Super Admin can change the active event.';
  end if;

  update ashtar_lions.annual_events
  set status = 'closed'
  where status = 'active'
    and (target_event_id is null or id <> target_event_id);

  if target_event_id is not null then
    update ashtar_lions.annual_events
    set status = 'active'
    where id = target_event_id;
  end if;
end;
$$;

grant execute on function ashtar_lions.set_active_event(uuid) to authenticated;

drop function if exists ashtar_lions.set_member_role(uuid, text);

create or replace function ashtar_lions.set_member_expense_sharing(target_user_id uuid, allow_share boolean)
returns void
language plpgsql
security definer
set search_path = ashtar_lions, public
as $$
begin
  if not ashtar_lions.is_super_admin() then
    raise exception 'Only Super Admin can update expense sharing access.';
  end if;

  update ashtar_lions.profiles
  set can_view_shared_expenses = coalesce(allow_share, false)
  where id = target_user_id
    and role <> 'super_admin';
end;
$$;

grant execute on function ashtar_lions.set_member_expense_sharing(uuid, boolean) to authenticated;

create or replace function ashtar_lions.set_member_contribution_sharing(target_user_id uuid, allow_share boolean)
returns void
language plpgsql
security definer
set search_path = ashtar_lions, public
as $$
begin
  if not ashtar_lions.is_super_admin() then
    raise exception 'Only Super Admin can update contribution sharing access.';
  end if;

  update ashtar_lions.profiles
  set can_view_shared_contributions = coalesce(allow_share, false)
  where id = target_user_id
    and role <> 'super_admin';
end;
$$;

grant execute on function ashtar_lions.set_member_contribution_sharing(uuid, boolean) to authenticated;

-- Review a payment request: ONLY upon 'approved' does it record into ashtar_lions.contributions
-- for that specific user and specific event.
create or replace function ashtar_lions.review_payment_request(target_request_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path = ashtar_lions, public
as $$
declare
  req ashtar_lions.payment_requests;
  new_contrib_id uuid;
begin
  if not ashtar_lions.is_super_admin() then
    raise exception 'Only Super Admin can approve or reject payment requests.';
  end if;

  if new_status not in ('pending', 'approved', 'rejected') then
    raise exception 'Invalid status: %', new_status;
  end if;

  select * into req
  from ashtar_lions.payment_requests
  where id = target_request_id
  for update;

  if not found then
    raise exception 'Payment request not found.';
  end if;

  if new_status = 'approved' then
    if req.contribution_id is null then
      insert into ashtar_lions.contributions (
        event_id,
        user_id,
        amount,
        contributor_name,
        payment_mode,
        transaction_ref,
        approval_status,
        reviewed_by,
        reviewed_at,
        note,
        contributed_on
      ) values (
        req.event_id,
        req.user_id,
        req.amount,
        req.contributor_name,
        req.payment_mode,
        req.transaction_ref,
        'approved',
        auth.uid(),
        now(),
        req.note,
        req.paid_on
      )
      returning id into new_contrib_id;
    else
      new_contrib_id := req.contribution_id;
    end if;

    update ashtar_lions.payment_requests
    set status = 'approved',
        contribution_id = new_contrib_id,
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = target_request_id;
  else
    if req.contribution_id is not null then
      delete from ashtar_lions.contributions where id = req.contribution_id;
    end if;

    update ashtar_lions.payment_requests
    set status = new_status,
        contribution_id = null,
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = target_request_id;
  end if;
end;
$$;

grant execute on function ashtar_lions.review_payment_request(uuid, text) to authenticated;

-- Guard payment_requests so members can only submit 'pending' and cannot self-approve
create or replace function ashtar_lions.guard_payment_request_status()
returns trigger
language plpgsql
security definer
set search_path = ashtar_lions, public
as $$
begin
  if not ashtar_lions.is_super_admin() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
      new.contribution_id := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
    elsif tg_op = 'UPDATE' then
      if new.status is distinct from old.status then
        raise exception 'Only Super Admin can approve or reject payments.';
      end if;
      if old.status = 'rejected' then
        new.status := 'pending';
        new.reviewed_by := null;
        new.reviewed_at := null;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_payment_request_status on ashtar_lions.payment_requests;
create trigger trg_guard_payment_request_status
  before insert or update on ashtar_lions.payment_requests
  for each row execute function ashtar_lions.guard_payment_request_status();

-- Clean up legacy triggers/functions if present
drop trigger if exists on_ashtar_lions_auth_user_created on auth.users;
drop trigger if exists trg_guard_contribution_approval on ashtar_lions.contributions;
drop function if exists ashtar_lions.handle_new_user();
drop function if exists ashtar_lions.is_username_available(text);
drop function if exists ashtar_lions.guard_contribution_approval();
drop function if exists ashtar_lions.review_contribution(uuid, text);

-- Prevent role changes from client sessions (admin cannot promote others to admin)
-- and restrict shared expense toggle updates to Super Admin.
create or replace function ashtar_lions.guard_profile_role_update()
returns trigger
language plpgsql
security definer
set search_path = ashtar_lions, public
as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null then
    raise exception 'User roles cannot be changed.';
  end if;
  if new.username is distinct from old.username and auth.uid() is not null then
    raise exception 'Username cannot be changed.';
  end if;
  if new.can_view_shared_expenses is distinct from old.can_view_shared_expenses
     and auth.uid() is not null
     and not ashtar_lions.is_super_admin() then
    raise exception 'Only Super Admin can update expense sharing access.';
  end if;
  if new.can_view_shared_contributions is distinct from old.can_view_shared_contributions
     and auth.uid() is not null
     and not ashtar_lions.is_super_admin() then
    raise exception 'Only Super Admin can update contribution sharing access.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role_update on ashtar_lions.profiles;
create trigger trg_guard_profile_role_update
  before update on ashtar_lions.profiles
  for each row execute function ashtar_lions.guard_profile_role_update();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table ashtar_lions.profiles enable row level security;
alter table ashtar_lions.annual_events enable row level security;
alter table ashtar_lions.contributions enable row level security;
alter table ashtar_lions.payment_requests enable row level security;
alter table ashtar_lions.expenses enable row level security;

drop policy if exists "profiles_select_own_or_admin" on ashtar_lions.profiles;
create policy "profiles_select_own_or_admin"
  on ashtar_lions.profiles for select
  using (id = auth.uid() or ashtar_lions.is_super_admin());

drop policy if exists "profiles_update_own_or_admin" on ashtar_lions.profiles;
create policy "profiles_update_own_or_admin"
  on ashtar_lions.profiles for update
  using (id = auth.uid() or ashtar_lions.is_super_admin())
  with check (id = auth.uid() or ashtar_lions.is_super_admin());

drop policy if exists "events_select_authenticated" on ashtar_lions.annual_events;
create policy "events_select_authenticated"
  on ashtar_lions.annual_events for select
  using (
    auth.uid() is not null
    and (
      ashtar_lions.is_super_admin()
      or status = 'active'
      or ashtar_lions.has_any_active_event()
      or ashtar_lions.member_can_view_event(id)
    )
  );

drop policy if exists "events_insert_admin" on ashtar_lions.annual_events;
create policy "events_insert_admin"
  on ashtar_lions.annual_events for insert
  with check (ashtar_lions.is_super_admin());

drop policy if exists "events_update_admin" on ashtar_lions.annual_events;
create policy "events_update_admin"
  on ashtar_lions.annual_events for update
  using (ashtar_lions.is_super_admin())
  with check (ashtar_lions.is_super_admin());

drop policy if exists "events_delete_admin" on ashtar_lions.annual_events;
create policy "events_delete_admin"
  on ashtar_lions.annual_events for delete
  using (ashtar_lions.is_super_admin());

-- Contributions: Members can read their own recorded payments across active & past events
-- (or all event contributions if shared by Super Admin). Writes are Super Admin only.
drop policy if exists "contributions_select_own_or_admin" on ashtar_lions.contributions;
create policy "contributions_select_own_or_admin"
  on ashtar_lions.contributions for select
  using (
    ashtar_lions.is_super_admin()
    or user_id = auth.uid()
    or ashtar_lions.can_view_shared_contributions()
  );

drop policy if exists "contributions_insert_own_or_admin" on ashtar_lions.contributions;
create policy "contributions_insert_own_or_admin"
  on ashtar_lions.contributions for insert
  with check (ashtar_lions.is_super_admin());

drop policy if exists "contributions_update_own_or_admin" on ashtar_lions.contributions;
create policy "contributions_update_own_or_admin"
  on ashtar_lions.contributions for update
  using (ashtar_lions.is_super_admin())
  with check (ashtar_lions.is_super_admin());

drop policy if exists "contributions_delete_own_or_admin" on ashtar_lions.contributions;
create policy "contributions_delete_own_or_admin"
  on ashtar_lions.contributions for delete
  using (ashtar_lions.is_super_admin());

-- Payment Requests: Members can read their own requests across active & past events;
-- insert/delete only allowed on the active event. Super Admin sees & reviews all.
drop policy if exists "payment_requests_select_own_or_admin" on ashtar_lions.payment_requests;
create policy "payment_requests_select_own_or_admin"
  on ashtar_lions.payment_requests for select
  using (
    ashtar_lions.is_super_admin()
    or user_id = auth.uid()
  );

drop policy if exists "payment_requests_insert_own_or_admin" on ashtar_lions.payment_requests;
create policy "payment_requests_insert_own_or_admin"
  on ashtar_lions.payment_requests for insert
  with check (
    ashtar_lions.is_super_admin()
    or (
      user_id = auth.uid()
      and exists (
        select 1 from ashtar_lions.annual_events e
        where e.id = event_id and e.status = 'active'
      )
    )
  );

drop policy if exists "payment_requests_update_own_or_admin" on ashtar_lions.payment_requests;
create policy "payment_requests_update_own_or_admin"
  on ashtar_lions.payment_requests for update
  using (ashtar_lions.is_super_admin())
  with check (ashtar_lions.is_super_admin());

drop policy if exists "payment_requests_delete_own_or_admin" on ashtar_lions.payment_requests;
create policy "payment_requests_delete_own_or_admin"
  on ashtar_lions.payment_requests for delete
  using (
    ashtar_lions.is_super_admin()
    or (
      user_id = auth.uid()
      and status <> 'approved'
      and exists (
        select 1 from ashtar_lions.annual_events e
        where e.id = event_id and e.status = 'active'
      )
    )
  );

-- Expenses: Members can read their own expenses across active & past events
-- (or all event expenses if shared by Super Admin). Writes remain restricted to the active event.
drop policy if exists "expenses_select_own_or_admin" on ashtar_lions.expenses;
create policy "expenses_select_own_or_admin"
  on ashtar_lions.expenses for select
  using (
    ashtar_lions.is_super_admin()
    or user_id = auth.uid()
    or ashtar_lions.can_view_shared_expenses()
  );

drop policy if exists "expenses_insert_own_or_admin" on ashtar_lions.expenses;
create policy "expenses_insert_own_or_admin"
  on ashtar_lions.expenses for insert
  with check (
    ashtar_lions.is_super_admin()
    or (
      user_id = auth.uid()
      and exists (
        select 1 from ashtar_lions.annual_events e
        where e.id = event_id and e.status = 'active'
      )
    )
  );

drop policy if exists "expenses_update_own_or_admin" on ashtar_lions.expenses;
create policy "expenses_update_own_or_admin"
  on ashtar_lions.expenses for update
  using (
    ashtar_lions.is_super_admin()
    or (
      user_id = auth.uid()
      and exists (
        select 1 from ashtar_lions.annual_events e
        where e.id = event_id and e.status = 'active'
      )
    )
  )
  with check (
    ashtar_lions.is_super_admin()
    or (
      user_id = auth.uid()
      and exists (
        select 1 from ashtar_lions.annual_events e
        where e.id = event_id and e.status = 'active'
      )
    )
  );

drop policy if exists "expenses_delete_own_or_admin" on ashtar_lions.expenses;
create policy "expenses_delete_own_or_admin"
  on ashtar_lions.expenses for delete
  using (
    ashtar_lions.is_super_admin()
    or (
      user_id = auth.uid()
      and exists (
        select 1 from ashtar_lions.annual_events e
        where e.id = event_id and e.status = 'active'
      )
    )
  );
