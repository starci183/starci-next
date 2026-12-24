-- Forward migration for the `core` (`learning`) database (`schema: public`, role: `app_be`).
-- Adds the local copies of what a learner's paired devices ran, written by the learning-worker from
-- `career.harness-result-recorded` and `career.lesson-run-recorded`, so `learning` never queries the career database.
-- `cli career announce-relay-runs` fills them from the results already stored.

create table public.harness_relay_results (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null,
    slot text not null,
    task_id text not null,
    check_id text not null,
    ref text not null default '',
    passed boolean not null,
    commit_sha text,
    why text,
    detail jsonb,
    ran_at timestamptz not null,
    source_event_id uuid not null,
    updated_at timestamptz not null default now(),
    constraint harness_relay_results_natural_key unique (learner_id, slot, task_id, check_id, ref)
);

create table public.lesson_relay_runs (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null,
    lesson_id text not null,
    scenario_id text not null,
    slot text,
    passed boolean not null,
    ran_at timestamptz not null,
    source_event_id uuid not null,
    updated_at timestamptz not null default now(),
    constraint lesson_relay_runs_natural_key unique (learner_id, lesson_id, scenario_id)
);

alter table public.harness_relay_results enable row level security;
alter table public.harness_relay_results force row level security;
revoke all on table public.harness_relay_results from public;
grant select, insert, update, delete on table public.harness_relay_results to app_be;
create policy harness_relay_results_app_be_all on public.harness_relay_results for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');

alter table public.lesson_relay_runs enable row level security;
alter table public.lesson_relay_runs force row level security;
revoke all on table public.lesson_relay_runs from public;
grant select, insert, update, delete on table public.lesson_relay_runs to app_be;
create policy lesson_relay_runs_app_be_all on public.lesson_relay_runs for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');
