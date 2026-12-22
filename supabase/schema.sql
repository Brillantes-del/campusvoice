-- CampusVoice schema for Supabase PostgreSQL.
-- Creates exactly three application tables. Apply in a clean Supabase project.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  constraint categories_name_length check (char_length(btrim(name)) between 1 and 100),
  constraint categories_name_trimmed check (name = btrim(name)),
  constraint categories_description_length check (char_length(description) <= 500)
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null,
  type text not null,
  message text not null,
  status text not null default 'Pending',
  is_archived boolean not null default false,
  reference_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint feedback_category_fk
    foreign key (category_id) references public.categories (id)
    on update cascade on delete restrict,
  constraint feedback_type_allowed check (type in ('complaint', 'suggestion')),
  constraint feedback_status_allowed check (status in ('Pending', 'Under Review', 'Resolved')),
  constraint feedback_reference_code_key unique (reference_code),
  constraint feedback_message_length check (char_length(btrim(message)) between 1 and 5000),
  constraint feedback_message_trimmed check (message = btrim(message)),
  constraint feedback_message_not_whitespace check (message ~ '[^[:space:]]')
);

create table if not exists public.feedback_updates (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null,
  status text not null,
  admin_note text,
  created_at timestamptz not null default now(),
  constraint feedback_updates_feedback_fk
    foreign key (feedback_id) references public.feedback (id)
    on update cascade on delete cascade,
  constraint feedback_updates_status_allowed
    check (status in ('Pending', 'Under Review', 'Resolved')),
  constraint feedback_updates_note_length
    check (admin_note is null or char_length(admin_note) <= 2000),
  constraint feedback_updates_note_trimmed
    check (admin_note is null or admin_note = btrim(admin_note))
);

create index if not exists feedback_category_created_idx
  on public.feedback (category_id, created_at desc);
create index if not exists feedback_status_created_idx
  on public.feedback (status, created_at desc);
create index if not exists feedback_message_search_idx
  on public.feedback using gin (to_tsvector('simple'::regconfig, message));
create index if not exists feedback_updates_feedback_created_idx
  on public.feedback_updates (feedback_id, created_at desc);
create index if not exists feedback_archived_created_idx
  on public.feedback (is_archived, created_at desc);
-- Keep updated_at current when an administrator edits a feedback row.
create or replace function public.set_feedback_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists feedback_set_updated_at on public.feedback;
create trigger feedback_set_updated_at
before update on public.feedback
for each row execute function public.set_feedback_updated_at();

-- Admin identity is held in Supabase Auth app_metadata, not an application table.
-- app_metadata is managed by trusted administrators; user_metadata is not trusted.
create or replace function public.is_campusvoice_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

revoke all on function public.is_campusvoice_admin() from public;
grant execute on function public.is_campusvoice_admin() to authenticated;

-- Keep the feedback row and its audit-history row in the same transaction.
-- The API must verify the administrator's Supabase access token before calling this
-- service-role-only function; the service-role key itself bypasses RLS.
create or replace function public.admin_update_feedback(
  p_feedback_id uuid,
  p_status text,
  p_admin_note text default null,
  p_category_id uuid default null
)
returns public.feedback
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_feedback public.feedback;
begin
  if p_status is null or p_status not in ('Pending', 'Under Review', 'Resolved') then
    raise exception 'Invalid feedback status.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.feedback
    where id = p_feedback_id and is_archived = true
  ) then
    raise exception 'Archived feedback must be restored before status updates.' using errcode = '22023';
  end if;

  if p_admin_note is not null then
    p_admin_note := nullif(pg_catalog.btrim(p_admin_note), '');
    if p_admin_note is not null and pg_catalog.char_length(p_admin_note) > 2000 then
      raise exception 'Administrative note is too long.' using errcode = '22023';
    end if;
  end if;

  update public.feedback
  set status = p_status,
      category_id = coalesce(p_category_id, category_id)
  where id = p_feedback_id
  returning * into updated_feedback;

  if not found then
    raise exception 'Feedback record not found.' using errcode = 'P0002';
  end if;

  insert into public.feedback_updates (feedback_id, status, admin_note)
  values (updated_feedback.id, updated_feedback.status, p_admin_note);

  return updated_feedback;
end;
$$;

revoke all on function public.admin_update_feedback(uuid, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.admin_update_feedback(uuid, text, text, uuid)
  to service_role;

create or replace function public.admin_moderate_feedback(
  p_feedback_id uuid,
  p_is_archived boolean,
  p_reason text default null
)
returns public.feedback
language plpgsql
security definer
set search_path = ''
as $$
declare
  moderated_feedback public.feedback;
  note_text text;
begin
  if p_is_archived is null then
    raise exception 'Archive action is required.' using errcode = '22023';
  end if;

  if p_is_archived then
    p_reason := nullif(pg_catalog.btrim(p_reason), '');
    if p_reason is null then
      raise exception 'An archive reason is required.' using errcode = '22023';
    end if;
    if pg_catalog.char_length(p_reason) > 2000 then
      raise exception 'Archive reason is too long.' using errcode = '22023';
    end if;
    note_text := 'Archived: ' || p_reason;
  else
    note_text := 'Restored';
    if p_reason is not null then
      p_reason := nullif(pg_catalog.btrim(p_reason), '');
      if p_reason is not null then
        if pg_catalog.char_length(p_reason) > 2000 then
          raise exception 'Restore reason is too long.' using errcode = '22023';
        end if;
        note_text := 'Restored: ' || p_reason;
      end if;
    end if;
  end if;

  update public.feedback
  set is_archived = p_is_archived
  where id = p_feedback_id
  returning * into moderated_feedback;

  if not found then
    raise exception 'Feedback record not found.' using errcode = 'P0002';
  end if;

  insert into public.feedback_updates (feedback_id, status, admin_note)
  values (moderated_feedback.id, moderated_feedback.status, note_text);

  return moderated_feedback;
end;
$$;

revoke all on function public.admin_moderate_feedback(uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function public.admin_moderate_feedback(uuid, boolean, text)
  to service_role;

alter table public.categories enable row level security;
alter table public.feedback enable row level security;
alter table public.feedback_updates enable row level security;

-- Start with no table privileges for browser roles, then grant only needed reads.
revoke all on table public.categories, public.feedback, public.feedback_updates
  from public, anon, authenticated;
grant all on table public.categories, public.feedback, public.feedback_updates
  to service_role;
grant select on table public.categories to anon, authenticated;
grant select on table public.feedback, public.feedback_updates to authenticated;

-- Categories are non-sensitive lookup values, so the public form can display them.
drop policy if exists categories_public_read on public.categories;
create policy categories_public_read
  on public.categories for select to anon, authenticated
  using (true);

-- Feedback and its history are readable only by authenticated administrators.
drop policy if exists feedback_admin_read on public.feedback;
create policy feedback_admin_read
  on public.feedback for select to authenticated
  using (public.is_campusvoice_admin());

drop policy if exists feedback_updates_admin_read on public.feedback_updates;
create policy feedback_updates_admin_read
  on public.feedback_updates for select to authenticated
  using (public.is_campusvoice_admin());

-- There are intentionally no browser-role INSERT/UPDATE/DELETE policies.
-- The validated backend writes through its private service-role connection.

insert into public.categories (name, description)
values
  ('Academic Concerns', 'Concerns related to classes, instruction, or academic support.'),
  ('Facilities and Equipment', 'Concerns related to campus spaces, equipment, or maintenance.'),
  ('Student Services', 'Concerns related to student-facing services and support.'),
  ('School Environment', 'Concerns related to safety, respect, or the campus environment.'),
  ('Other', 'Feedback that does not fit another listed category.')
on conflict (name) do update
set description = excluded.description;
