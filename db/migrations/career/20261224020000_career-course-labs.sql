-- The `career` database's own copy of the live labs the relay runs on a learner's machine, written by career-worker from
-- `learning.course-lab-published`: one row per lesson of a course. The contract is held as a document; the learner files, the NestJS
-- version and the hidden grading files stay in the app's object storage under `sha256/<sha256>`, a row holds key, digest and size.
-- A withdrawn lab keeps its row with no contract, so an older announcement that arrives late cannot bring it back.
create table career.career_course_labs (
    course_id text not null,
    lesson_id text not null,
    revision integer not null,
    is_free boolean not null,
    contract jsonb,
    bugs_key text,
    bugs_sha256 text,
    bugs_size integer,
    nestjs_key text,
    nestjs_sha256 text,
    nestjs_size integer,
    hidden_key text,
    hidden_sha256 text,
    hidden_size integer,
    source_event_id uuid not null,
    updated_at timestamptz not null,
    constraint career_course_labs_pkey primary key (course_id, lesson_id)
);

create index career_course_labs_lesson_idx on career.career_course_labs (lesson_id);

alter table career.career_course_labs enable row level security;
alter table career.career_course_labs force row level security;
revoke all on table career.career_course_labs from public;
grant select, insert, update, delete on table career.career_course_labs to career_app;
grant select on table career.career_course_labs to career_readonly;
create policy career_course_labs_career_app_all on career.career_course_labs for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy career_course_labs_career_readonly_select on career.career_course_labs for select to career_readonly using (current_user = 'career_readonly');
