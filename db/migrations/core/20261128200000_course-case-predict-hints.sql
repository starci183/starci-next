-- Essentials (owner 2026-11-28, learning upgrade step 1): what a learner does with a case besides running it.
--   predicted_option: the option the learner chose before the case's first run ('' means they skipped the question), null before.
--   predicted_at:     when the prediction was stored.
--   hint_opened_at:   when the newest hint level was opened; the next level opens only after a run stored later than this.
--   assisted:         true when the case first turned green after the learner had opened its solution ("Đạt · có trợ giúp"); never mastery.
-- Idempotent: a second run finds the columns and changes nothing; every existing mark starts with no prediction, no hint time (its
-- hint levels stay open, never locked again) and unassisted.
alter table public.course_case_marks add column if not exists predicted_option text;
alter table public.course_case_marks add column if not exists predicted_at timestamptz;
alter table public.course_case_marks add column if not exists hint_opened_at timestamptz;
alter table public.course_case_marks add column if not exists assisted boolean not null default false;
