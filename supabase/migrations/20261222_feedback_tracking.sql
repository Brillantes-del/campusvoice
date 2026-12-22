-- CampusVoice anonymous feedback tracking migration.
-- Safe for existing installations: adds nullable references without changing/deleting feedback.

alter table public.feedback
  add column if not exists reference_code text;

-- Multiple NULL values are allowed for older records; all new API submissions receive a code.
-- PostgreSQL creates the unique lookup index for this constraint automatically.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'feedback_reference_code_key'
      and conrelid = 'public.feedback'::regclass
  ) then
    alter table public.feedback
      add constraint feedback_reference_code_key unique (reference_code);
  end if;
end;
$$;
