-- CampusVoice feedback moderation migration.
-- Safe to run on an existing database: keeps all existing records and tables.

alter table public.feedback
  add column if not exists is_archived boolean not null default false;

create index if not exists feedback_archived_created_idx
  on public.feedback (is_archived, created_at desc);

-- Prevent normal status/category updates while feedback is archived.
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

-- Archive or restore feedback without changing its existing status.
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
