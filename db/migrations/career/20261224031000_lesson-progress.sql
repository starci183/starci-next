-- Forward migration for the `career` database (`schema: career`, roles: `career_app`, `career_readonly`).
-- Adds the local read projection `career_lesson_progress_projections` (one row per learner, lesson and proved outcome), written by
-- career-worker from `learning.lesson-progress-changed`, so the experience engine grades a lesson without asking the learning database.
-- A level never goes down; an outcome without a row is not proved.

create table career.career_lesson_progress_projections (
    learner_id uuid not null,
    lesson_id text not null,
    outcome_id text not null,
    proved smallint not null,
    source_event_id uuid not null,
    updated_at timestamptz not null default now(),
    primary key (learner_id, lesson_id, outcome_id),
    constraint ck_career_lesson_progress_projections_proved check (proved between 1 and 2)
);

alter table career.career_lesson_progress_projections enable row level security;
alter table career.career_lesson_progress_projections force row level security;
revoke all on table career.career_lesson_progress_projections from public;
grant select, insert, update, delete on table career.career_lesson_progress_projections to career_app;
grant select on table career.career_lesson_progress_projections to career_readonly;
create policy career_lesson_progress_projections_career_app_all on career.career_lesson_progress_projections for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy career_lesson_progress_projections_career_readonly_select on career.career_lesson_progress_projections for select to career_readonly using (current_user = 'career_readonly');
