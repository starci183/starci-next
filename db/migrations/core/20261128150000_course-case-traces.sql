-- Essentials (owner 2026-11-28): when a case run is red, the lesson page tells "Chuyện vừa xảy ra", a timeline of the requests, responses,
-- injected faults and database writes the lab logged across its services. The learner's relay uploads it right after the run's result
-- (`case.trace`); the server keeps only the newest run's timeline per learner and case (one row, replaced by a newer run, never grown),
-- bounded to a hundred events, and serves it through its own query, never through the lesson door.
-- Idempotent: a second run finds the table and changes nothing.
create table if not exists public.course_case_traces (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null,
    lesson_id text not null,
    case_id text not null,
    ran_at timestamptz not null,
    events jsonb not null,
    created_at timestamptz not null,
    constraint course_case_traces_natural_key unique (learner_id, lesson_id, case_id),
    constraint ck_course_case_traces_events check (jsonb_typeof(events) = 'array' and jsonb_array_length(events) between 1 and 100)
);

alter table public.course_case_traces enable row level security;
alter table public.course_case_traces force row level security;
revoke all on table public.course_case_traces from public;
grant select, insert, update, delete on table public.course_case_traces to app_be;

drop policy if exists course_case_traces_app_be_all on public.course_case_traces;
create policy course_case_traces_app_be_all on public.course_case_traces
    for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');
