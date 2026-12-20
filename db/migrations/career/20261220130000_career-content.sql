-- Forward migration for the `career` database (`schema: career`, roles: `career_app`, `career_readonly`).
-- Adds the local copies of the learning content the relay hands to paired devices, written by career-worker from
-- `learning.harness-pack-published` (`career_harness_packs`: one row per harness build, doctor pack or trap, the claim check of its
-- live tarball and its build record) and `learning.lesson-runnable-published` (`career_lesson_runnables`: one row per lesson, its live
-- Essentials definition and the claim checks of its source and bug-pack tarballs), so career-api serves them in `career` and never
-- queries the core database. The tarballs stay in the app's object storage under `sha256/<sha256>`; a row holds key, digest and size.

create table career.career_harness_packs (
    kind text not null,
    content_key text not null,
    version text not null,
    pack_key text not null,
    pack_sha256 text not null,
    pack_size integer not null,
    build jsonb,
    source_event_id uuid not null,
    updated_at timestamptz not null default now(),
    constraint career_harness_packs_pkey primary key (kind, content_key)
);

alter table career.career_harness_packs enable row level security;
alter table career.career_harness_packs force row level security;
revoke all on table career.career_harness_packs from public;
grant select, insert, update, delete on table career.career_harness_packs to career_app;
grant select on table career.career_harness_packs to career_readonly;
create policy career_harness_packs_career_app_all on career.career_harness_packs for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy career_harness_packs_career_readonly_select on career.career_harness_packs for select to career_readonly using (current_user = 'career_readonly');

create table career.career_lesson_runnables (
    lesson_id text primary key,
    version text not null,
    essential jsonb,
    source_key text,
    source_sha256 text,
    source_size integer,
    bugs_key text,
    bugs_sha256 text,
    bugs_size integer,
    source_event_id uuid not null,
    updated_at timestamptz not null default now()
);

alter table career.career_lesson_runnables enable row level security;
alter table career.career_lesson_runnables force row level security;
revoke all on table career.career_lesson_runnables from public;
grant select, insert, update, delete on table career.career_lesson_runnables to career_app;
grant select on table career.career_lesson_runnables to career_readonly;
create policy career_lesson_runnables_career_app_all on career.career_lesson_runnables for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy career_lesson_runnables_career_readonly_select on career.career_lesson_runnables for select to career_readonly using (current_user = 'career_readonly');
