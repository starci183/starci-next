-- Isolated baseline for the `career` database (`schema: career`).
-- Owns: career (experience_items, review_decisions, reviewers),
--       project (projects, project_check_documents, project_ci_runs, project_concepts, project_evidence, project_probe_runs, project_proofs),
--       relay (relay_devices, relay_events, relay_lab_states, relay_lab_submissions, relay_pair_codes, relay_lab_events),
--       inbox_claims, rate_windows (+ http_security_rate_windows), queue/jobs/job_effects + functions,
--       transactional message_outbox + functions, transactional message_inbox + functions,
--       and local read projections (practice_summary_projections, lesson_catalog_projections).
-- Zero cross-schema foreign keys or SQL references; UUID primary keys; indexed foreign keys;
-- forced row-level security for `career_app` and `career_readonly`.

create schema if not exists career;

alter role career_app login noinherit nocreatedb nocreaterole;
alter role career_readonly login noinherit nocreatedb nocreaterole;

revoke all on schema career from public;
grant all on schema career to career_owner, career_migrator;
grant usage on schema career to career_app, career_readonly;

-- ---------------------------------------------------------------------------
-- Career tables
-- ---------------------------------------------------------------------------

create table career.career_experience_items (
    id uuid primary key default gen_random_uuid(),
    item_id uuid not null default gen_random_uuid(),
    verification_code text not null,
    learner_id uuid not null,
    item_type text not null,
    part text not null,
    subject text not null,
    project_id text,
    evidence jsonb not null,
    evidence_revision integer not null default 1,
    slot_values jsonb not null,
    grade jsonb,
    draft_line jsonb,
    line jsonb,
    state text not null,
    assignee_id uuid,
    teacher_only boolean not null default false,
    submitted_at timestamptz,
    due_at timestamptz,
    signer_id uuid,
    signer_role text,
    signed_at timestamptz,
    revoked_at timestamptz,
    return_note text,
    return_count integer not null default 0,
    returned_line jsonb,
    returned_evidence_revision integer,
    shown_publicly boolean not null default false,
    revision integer not null default 1,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint career_experience_items_natural_key unique (item_id),
    constraint career_experience_items_verification_code_key unique (verification_code),
    constraint career_experience_items_check check (state <> 'verified'::text or (signer_id is not null and signed_at is not null)),
    constraint career_experience_items_check1 check (shown_publicly = false or state = 'verified'::text),
    constraint career_experience_items_evidence_check check (jsonb_typeof(evidence) = 'array'::text),
    constraint career_experience_items_part_check check (part = any (array['essentials'::text, 'projects'::text, 'incidents'::text, 'practice'::text, 'harness'::text])),
    constraint career_experience_items_signer_role_check check (signer_role = any (array['TEACHER'::text, 'REVIEWER'::text])),
    constraint career_experience_items_state_check check (state = any (array['practising'::text, 'ai-graded'::text, 'pending-review'::text, 'verified'::text, 'returned'::text, 'revoked'::text])),
    constraint career_experience_items_subject_check check (char_length(subject) >= 1 and char_length(subject) <= 300)
);

create index ix_career_items_learner on career.career_experience_items (learner_id, updated_at desc);
create index ix_career_items_queue on career.career_experience_items (state, due_at);
create unique index ux_career_items_open on career.career_experience_items (learner_id, item_type, subject)
    where state <> 'revoked'::text;

create table career.career_review_decisions (
    id uuid primary key default gen_random_uuid(),
    decision_id uuid not null default gen_random_uuid(),
    career_experience_item_id uuid not null references career.career_experience_items (item_id),
    action text not null,
    actor_id uuid,
    actor_role text not null,
    from_state text,
    to_state text not null,
    note text,
    snapshot jsonb not null,
    at timestamptz not null,
    constraint career_review_decisions_natural_key unique (decision_id),
    constraint career_review_decisions_action_check check (action = any (array['grade'::text, 'submit'::text, 'resubmit'::text, 'assign'::text, 'approve'::text, 'return'::text, 'escalate'::text, 'revoke'::text])),
    constraint career_review_decisions_actor_role_check check (actor_role = any (array['learner'::text, 'REVIEWER'::text, 'TEACHER'::text, 'system'::text]))
);

create index ix_career_decisions_item on career.career_review_decisions (career_experience_item_id, at);

create table career.career_reviewers (
    id uuid primary key default gen_random_uuid(),
    appointment_id uuid not null default gen_random_uuid(),
    reviewer_id uuid not null,
    parts jsonb not null,
    capacity integer not null,
    conflicts jsonb not null,
    appointed_by uuid not null,
    appointed_at timestamptz not null,
    ended_at timestamptz,
    constraint career_reviewers_natural_key unique (appointment_id),
    constraint career_reviewers_capacity_check check (capacity > 0),
    constraint career_reviewers_conflicts_check check (jsonb_typeof(conflicts) = 'array'::text),
    constraint career_reviewers_parts_check check (jsonb_typeof(parts) = 'array'::text)
);

create unique index ux_career_reviewers_active on career.career_reviewers (reviewer_id)
    where ended_at is null;

-- ---------------------------------------------------------------------------
-- Project tables
-- ---------------------------------------------------------------------------

create table career.projects (
    id uuid primary key default gen_random_uuid(),
    project_id uuid not null default gen_random_uuid(),
    learner_id uuid not null,
    name text not null,
    kind varchar(8) not null,
    topic text not null,
    language text not null,
    stack text not null,
    track varchar(16),
    repo_url text,
    deployed_url text,
    ci_secret text not null,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    github_repository text,
    github_repository_id text,
    constraint projects_natural_key unique (project_id),
    constraint ck_projects_kind check (kind = any (array['app'::varchar, 'agent'::varchar])),
    constraint ck_projects_track check (track is null or track = any (array['claude'::varchar, 'openclaw'::varchar, 'hermes'::varchar]))
);

create index ix_projects_learner on career.projects (learner_id, created_at desc);

create table career.project_check_documents (
    id uuid primary key default gen_random_uuid(),
    document_set text not null,
    document_key text not null,
    body jsonb not null,
    imported_at timestamptz not null,
    constraint project_check_documents_natural_key unique (document_set, document_key)
);

create table career.project_ci_runs (
    id uuid primary key default gen_random_uuid(),
    project_id uuid not null references career.projects (project_id) on delete cascade,
    run_id text not null,
    commit_sha text not null,
    passed boolean not null,
    received_at timestamptz not null,
    attestation varchar(16) not null default 'signed-only'::varchar,
    constraint project_ci_runs_natural_key unique (project_id, run_id),
    constraint ck_project_ci_runs_attestation check (attestation = any (array['attested'::varchar, 'signed-only'::varchar]))
);

create table career.project_concepts (
    id uuid primary key default gen_random_uuid(),
    project_id uuid not null references career.projects (project_id) on delete cascade,
    concept_id text not null,
    location text,
    endpoint text,
    sample_body text,
    updated_at timestamptz not null,
    constraint project_concepts_natural_key unique (project_id, concept_id)
);

create table career.project_evidence (
    id uuid primary key default gen_random_uuid(),
    evidence_id uuid not null default gen_random_uuid(),
    project_id uuid not null references career.projects (project_id) on delete cascade,
    concept_id text not null,
    slot varchar(12) not null,
    source varchar(16) not null,
    passed boolean not null,
    ref text not null,
    run_id text not null,
    commit_sha text,
    detail jsonb not null,
    at timestamptz not null,
    constraint project_evidence_natural_key unique (evidence_id),
    constraint ux_project_evidence_run unique (project_id, source, run_id, concept_id, slot, ref),
    constraint ck_project_evidence_slot check (slot = any (array['test'::varchar, 'e2e'::varchar, 'probe'::varchar, 'code-read'::varchar])),
    constraint ck_project_evidence_source check (source = any (array['relay'::varchar, 'ci'::varchar, 'ci-signed'::varchar, 'server-probe'::varchar, 'ai'::varchar]))
);

create index ix_project_evidence_latest on career.project_evidence (project_id, concept_id, slot, source, ref, at desc);

create table career.project_probe_runs (
    id uuid primary key default gen_random_uuid(),
    run_id uuid not null default gen_random_uuid(),
    project_id uuid not null references career.projects (project_id) on delete cascade,
    url text not null,
    passed boolean not null,
    results jsonb not null,
    at timestamptz not null,
    constraint project_probe_runs_natural_key unique (run_id)
);

create index ix_project_probe_runs_project on career.project_probe_runs (project_id, at desc);

create table career.project_proofs (
    id uuid primary key default gen_random_uuid(),
    project_id uuid not null references career.projects (project_id) on delete cascade,
    subject text not null,
    proved_at timestamptz not null,
    constraint project_proofs_natural_key unique (project_id, subject)
);

-- ---------------------------------------------------------------------------
-- Relay tables
-- ---------------------------------------------------------------------------

create table career.relay_devices (
    id uuid primary key default gen_random_uuid(),
    device_id uuid not null default gen_random_uuid(),
    learner_id uuid,
    name text not null,
    platform text not null,
    device_code_digest varchar(64) not null,
    user_code varchar(9) not null,
    status text not null,
    token_digest varchar(64),
    created_at timestamptz not null,
    expires_at timestamptz not null,
    confirmed_at timestamptz,
    last_seen_at timestamptz,
    revoked_at timestamptz,
    online_since timestamptz,
    public_key text,
    constraint relay_devices_natural_key unique (device_id),
    constraint ck_relay_devices_learner check ((status = 'pending'::text) = (learner_id is null)),
    constraint ck_relay_devices_platform check (platform = any (array['windows'::text, 'macos'::text, 'linux'::text])),
    constraint ck_relay_devices_status check (status = any (array['pending'::text, 'confirmed'::text, 'active'::text, 'revoked'::text])),
    constraint ck_relay_devices_token check ((status = 'active'::text) = (token_digest is not null))
);

create index ix_relay_devices_learner on career.relay_devices (learner_id, confirmed_at desc);
create unique index ux_relay_devices_device_code on career.relay_devices (device_code_digest);
create unique index ux_relay_devices_pending_user_code on career.relay_devices (user_code)
    where status = 'pending'::text;
create unique index ux_relay_devices_token on career.relay_devices (token_digest)
    where token_digest is not null;

create table career.relay_events (
    id uuid primary key default gen_random_uuid(),
    device_id uuid not null,
    event_id uuid not null,
    learner_id uuid not null,
    kind text not null,
    task_id text not null,
    run_id text not null,
    check_id text,
    concept_id text,
    slot text,
    ref text,
    passed boolean,
    exit_code integer,
    duration_ms integer,
    commit_sha text,
    body text,
    created_at timestamptz not null,
    detail jsonb,
    constraint relay_events_natural_key unique (device_id, event_id),
    constraint ck_relay_events_body check (body is null or length(body) <= 16384),
    constraint ck_relay_events_kind check (kind = any (array['check.started'::text, 'check.result'::text, 'log'::text, 'manifest.ack'::text])),
    constraint ck_relay_events_slot check (
        slot is null or slot = any (array[
            'test'::text, 'e2e'::text, 'probe'::text, 'scenario'::text, 'challenge'::text,
            'bugs'::text, 'harness-stage'::text, 'harness-doctor'::text, 'harness-trial'::text
        ])
    )
);

create index ix_relay_events_task on career.relay_events (learner_id, task_id, created_at);

create table career.relay_lab_states (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null,
    course_id text not null,
    lesson_id text not null,
    device_id uuid not null,
    boot jsonb not null default '{}'::jsonb,
    tests jsonb,
    files jsonb,
    chaos_on jsonb not null default '[]'::jsonb,
    last_synced_at timestamptz,
    updated_at timestamptz not null,
    constraint relay_lab_states_natural_key unique (learner_id, course_id, lesson_id)
);

create table career.relay_lab_submissions (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null,
    course_id text not null,
    lesson_id text not null,
    nonce text not null,
    seed_order jsonb not null,
    commit_sha text,
    status text not null,
    tests jsonb,
    passed boolean not null default false,
    reject_reason text,
    hints_opened integer not null default 0,
    time_spent_ms integer not null default 0,
    design_doc jsonb not null default '[]'::jsonb,
    device_id uuid not null,
    created_at timestamptz not null,
    graded_at timestamptz,
    constraint ck_relay_lab_submissions_status check (status = any (array['queued'::text, 'running'::text, 'graded'::text, 'rejected'::text])),
    constraint ck_relay_lab_submissions_nonce check (nonce ~ '^[0-9a-f]{64}$'),
    constraint ck_relay_lab_submissions_commit check (commit_sha is null or commit_sha ~ '^[0-9a-f]{40}$'),
    constraint ck_relay_lab_submissions_counts check (hints_opened >= 0 and time_spent_ms >= 0)
);

create index ix_relay_lab_submissions_lab on career.relay_lab_submissions (learner_id, course_id, lesson_id, created_at desc);

create table career.relay_pair_codes (
    id uuid primary key default gen_random_uuid(),
    code_digest varchar(64) not null,
    learner_id uuid not null,
    created_at timestamptz not null,
    expires_at timestamptz not null,
    used_at timestamptz,
    constraint relay_pair_codes_natural_key unique (code_digest)
);

create index ix_relay_pair_codes_learner on career.relay_pair_codes (learner_id);

create table career.relay_lab_events (
    id uuid primary key default gen_random_uuid(),
    device_id uuid not null,
    event_id uuid not null,
    created_at timestamptz not null,
    constraint relay_lab_events_natural_key unique (device_id, event_id)
);

-- ---------------------------------------------------------------------------
-- Platform: inbox_claims & rate_windows
-- ---------------------------------------------------------------------------

create table career.inbox_claims (
    id uuid primary key default gen_random_uuid(),
    source varchar(200) not null,
    event_id varchar(200) not null,
    claimed_at timestamptz not null,
    request_fingerprint varchar(64),
    outcome jsonb,
    constraint inbox_claims_natural_key unique (source, event_id)
);

create index inbox_claims_client_retention_idx on career.inbox_claims (claimed_at, source, event_id)
    where (source::text like 'client:%'::text) and request_fingerprint is not null and outcome is not null;

create table career.rate_windows (
    id uuid primary key default gen_random_uuid(),
    key varchar(128) not null,
    hits integer not null,
    reset_at timestamptz not null,
    constraint rate_windows_natural_key unique (key),
    constraint ck_rate_windows_hits check (hits > 0)
);

create index ix_rate_windows_reset_at on career.rate_windows (reset_at);

create table career.http_security_rate_windows (
    id uuid primary key default gen_random_uuid(),
    key varchar(128) not null,
    hits integer not null,
    reset_at timestamptz not null,
    constraint http_security_rate_windows_natural_key unique (key),
    constraint ck_http_security_rate_windows_hits check (hits > 0)
);

create index ix_http_security_rate_windows_reset_at on career.http_security_rate_windows (reset_at);

-- ---------------------------------------------------------------------------
-- Platform: durable job queue (queue, jobs, job_effects) + functions
-- ---------------------------------------------------------------------------

create table career.queue (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    paused boolean not null default false,
    concurrency integer not null default 1,
    updated_at timestamptz not null default now(),
    constraint queue_natural_key unique (name),
    constraint ck_queue_concurrency check (concurrency > 0)
);

create table career.jobs (
    id uuid primary key default gen_random_uuid(),
    queue_name text not null references career.queue (name),
    kind text not null,
    dedupe_key text,
    payload jsonb not null default '{}'::jsonb,
    status text not null default 'queued',
    priority integer not null default 0,
    attempts integer not null default 0,
    max_attempts integer not null default 5,
    run_at timestamptz not null default now(),
    locked_until timestamptz,
    locked_by text,
    last_error text,
    completed_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint ck_jobs_status check (status = any (array['queued'::text, 'running'::text, 'completed'::text, 'failed'::text, 'dead'::text])),
    constraint ck_jobs_attempts check (attempts >= 0 and max_attempts > 0),
    constraint ck_jobs_payload check (jsonb_typeof(payload) = 'object'::text)
);

create index ix_jobs_queue_name on career.jobs (queue_name);
create index ix_jobs_queue_ready on career.jobs (queue_name, priority desc, run_at asc, created_at asc)
    where status = 'queued'::text;
create index ix_jobs_running_lock on career.jobs (locked_until)
    where status = 'running'::text;
create unique index ux_jobs_active_dedupe on career.jobs (queue_name, kind, dedupe_key)
    where dedupe_key is not null and status = any (array['queued'::text, 'running'::text]);

create table career.job_effects (
    id uuid primary key default gen_random_uuid(),
    job_id uuid not null references career.jobs (id) on delete cascade,
    effect_key text not null,
    result jsonb not null default '{}'::jsonb,
    recorded_at timestamptz not null default now(),
    constraint job_effects_natural_key unique (job_id, effect_key),
    constraint ck_job_effects_result check (jsonb_typeof(result) = 'object'::text)
);

create index ix_job_effects_job on career.job_effects (job_id);

create function career.job_enqueue(
    p_queue_name text,
    p_kind text,
    p_payload jsonb default '{}'::jsonb,
    p_dedupe_key text default null,
    p_priority integer default 0,
    p_max_attempts integer default 5,
    p_run_at timestamptz default now()
)
    returns uuid
    language plpgsql
    volatile
    set search_path to ''
    as $$
declare
    v_id uuid;
begin
    insert into career.queue (name)
    values (p_queue_name)
    on conflict (name) do nothing;

    insert into career.jobs (
        queue_name, kind, dedupe_key, payload, priority, max_attempts, run_at
    )
    values (
        p_queue_name, p_kind, p_dedupe_key, coalesce(p_payload, '{}'::jsonb), coalesce(p_priority, 0), greatest(coalesce(p_max_attempts, 5), 1), coalesce(p_run_at, now())
    )
    on conflict do nothing
    returning id into v_id;

    return v_id;
end;
$$;

create function career.job_claim(
    p_queue_name text,
    p_worker text,
    p_batch_size integer,
    p_lease_seconds integer,
    p_now timestamptz default now()
)
    returns setof career.jobs
    language sql
    volatile
    set search_path to ''
    as $$
    with picked as (
        select j.id
          from career.jobs as j
          join career.queue as q on q.name = j.queue_name
         where j.queue_name = p_queue_name
           and q.paused = false
           and (
               (j.status = 'queued'::text and j.run_at <= p_now)
               or (j.status = 'running'::text and j.locked_until <= p_now)
           )
         order by j.priority desc, j.run_at asc, j.created_at asc
         limit greatest(p_batch_size, 0)
         for update of j skip locked
    )
    update career.jobs as j
       set status = 'running'::text,
           locked_by = p_worker,
           locked_until = p_now + make_interval(secs => greatest(p_lease_seconds, 1)),
           attempts = j.attempts + 1,
           updated_at = p_now
      from picked
     where j.id = picked.id
    returning j.*;
$$;

create function career.job_complete(
    p_job_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update career.jobs
       set status = 'completed'::text,
           completed_at = p_now,
           locked_until = null,
           locked_by = null,
           last_error = null,
           updated_at = p_now
     where id = p_job_id;
$$;

create function career.job_fail(
    p_job_id uuid,
    p_error text,
    p_retry_at timestamptz,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update career.jobs
       set status = case when attempts >= max_attempts then 'dead'::text else 'queued'::text end,
           run_at = coalesce(p_retry_at, p_now),
           locked_until = null,
           locked_by = null,
           last_error = p_error,
           updated_at = p_now
     where id = p_job_id;
$$;

create function career.job_prune(
    p_before timestamptz,
    p_limit integer default 500
)
    returns integer
    language sql
    volatile
    set search_path to ''
    as $$
    with doomed as (
        select id
          from career.jobs
         where status = any (array['completed'::text, 'dead'::text])
           and updated_at < p_before
         order by updated_at asc
         limit greatest(p_limit, 0)
         for update skip locked
    ), deleted as (
        delete from career.jobs as j
         using doomed
         where j.id = doomed.id
        returning j.id
    )
    select count(*)::integer from deleted;
$$;

revoke execute on function career.job_enqueue(text, text, jsonb, text, integer, integer, timestamptz) from public;
grant execute on function career.job_enqueue(text, text, jsonb, text, integer, integer, timestamptz) to career_app;
revoke execute on function career.job_claim(text, text, integer, integer, timestamptz) from public;
grant execute on function career.job_claim(text, text, integer, integer, timestamptz) to career_app;
revoke execute on function career.job_complete(uuid, timestamptz) from public;
grant execute on function career.job_complete(uuid, timestamptz) to career_app;
revoke execute on function career.job_fail(uuid, text, timestamptz, timestamptz) from public;
grant execute on function career.job_fail(uuid, text, timestamptz, timestamptz) to career_app;
revoke execute on function career.job_prune(timestamptz, integer) from public;
grant execute on function career.job_prune(timestamptz, integer) to career_app;

-- ---------------------------------------------------------------------------
-- Platform: transactional message_outbox + functions
-- ---------------------------------------------------------------------------

create table career.message_outbox (
    id uuid primary key default gen_random_uuid(),
    event_id uuid not null,
    topic text not null,
    routing_key text not null,
    aggregate_type text not null,
    aggregate_id text not null,
    payload jsonb not null,
    headers jsonb not null default '{}'::jsonb,
    status text not null default 'pending',
    attempts integer not null default 0,
    available_at timestamptz not null default now(),
    locked_until timestamptz,
    locked_by text,
    published_at timestamptz,
    last_error text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint message_outbox_event_id_key unique (event_id),
    constraint ck_message_outbox_status check (status = any (array['pending'::text, 'publishing'::text, 'published'::text, 'dead'::text])),
    constraint ck_message_outbox_attempts check (attempts >= 0),
    constraint ck_message_outbox_payload check (jsonb_typeof(payload) = 'object'::text),
    constraint ck_message_outbox_headers check (jsonb_typeof(headers) = 'object'::text)
);

create index ix_message_outbox_ready on career.message_outbox (available_at, created_at)
    where status = 'pending'::text;
create index ix_message_outbox_locked on career.message_outbox (locked_until)
    where status = 'publishing'::text;
create index ix_message_outbox_published on career.message_outbox (published_at)
    where status = 'published'::text;

create function career.message_outbox_enqueue(
    p_event_id uuid,
    p_topic text,
    p_routing_key text,
    p_aggregate_type text,
    p_aggregate_id text,
    p_payload jsonb,
    p_headers jsonb default '{}'::jsonb,
    p_available_at timestamptz default now()
)
    returns uuid
    language sql
    volatile
    set search_path to ''
    as $$
    insert into career.message_outbox (
        event_id, topic, routing_key, aggregate_type, aggregate_id, payload, headers, available_at
    )
    values (
        p_event_id, p_topic, p_routing_key, p_aggregate_type, p_aggregate_id, p_payload, coalesce(p_headers, '{}'::jsonb), coalesce(p_available_at, now())
    )
    on conflict (event_id) do update set event_id = excluded.event_id
    returning id;
$$;

create function career.message_outbox_claim(
    p_worker text,
    p_batch_size integer,
    p_lease_seconds integer,
    p_now timestamptz default now()
)
    returns setof career.message_outbox
    language sql
    volatile
    set search_path to ''
    as $$
    with picked as (
        select id
          from career.message_outbox
         where (status = 'pending'::text and available_at <= p_now)
            or (status = 'publishing'::text and locked_until <= p_now)
         order by available_at asc, created_at asc
         limit greatest(p_batch_size, 0)
         for update skip locked
    )
    update career.message_outbox as m
       set status = 'publishing'::text,
           locked_by = p_worker,
           locked_until = p_now + make_interval(secs => greatest(p_lease_seconds, 1)),
           attempts = m.attempts + 1,
           updated_at = p_now
      from picked
     where m.id = picked.id
    returning m.*;
$$;

create function career.message_outbox_mark_published(
    p_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update career.message_outbox
       set status = 'published'::text,
           published_at = p_now,
           locked_until = null,
           locked_by = null,
           last_error = null,
           updated_at = p_now
     where id = p_id;
$$;

create function career.message_outbox_fail(
    p_id uuid,
    p_error text,
    p_retry_at timestamptz,
    p_dead boolean default false,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update career.message_outbox
       set status = case when p_dead then 'dead'::text else 'pending'::text end,
           available_at = coalesce(p_retry_at, p_now),
           locked_until = null,
           locked_by = null,
           last_error = p_error,
           updated_at = p_now
     where id = p_id;
$$;

create function career.message_outbox_prune(
    p_before timestamptz,
    p_limit integer default 500
)
    returns integer
    language sql
    volatile
    set search_path to ''
    as $$
    with doomed as (
        select id
          from career.message_outbox
         where status = 'published'::text
           and published_at < p_before
         order by published_at asc
         limit greatest(p_limit, 0)
         for update skip locked
    ), deleted as (
        delete from career.message_outbox as m
         using doomed
         where m.id = doomed.id
        returning m.id
    )
    select count(*)::integer from deleted;
$$;

revoke execute on function career.message_outbox_enqueue(uuid, text, text, text, text, jsonb, jsonb, timestamptz) from public;
grant execute on function career.message_outbox_enqueue(uuid, text, text, text, text, jsonb, jsonb, timestamptz) to career_app;
revoke execute on function career.message_outbox_claim(text, integer, integer, timestamptz) from public;
grant execute on function career.message_outbox_claim(text, integer, integer, timestamptz) to career_app;
revoke execute on function career.message_outbox_mark_published(uuid, timestamptz) from public;
grant execute on function career.message_outbox_mark_published(uuid, timestamptz) to career_app;
revoke execute on function career.message_outbox_fail(uuid, text, timestamptz, boolean, timestamptz) from public;
grant execute on function career.message_outbox_fail(uuid, text, timestamptz, boolean, timestamptz) to career_app;
revoke execute on function career.message_outbox_prune(timestamptz, integer) from public;
grant execute on function career.message_outbox_prune(timestamptz, integer) to career_app;

-- ---------------------------------------------------------------------------
-- Platform: transactional message_inbox + functions
-- ---------------------------------------------------------------------------

create table career.message_inbox (
    id uuid primary key default gen_random_uuid(),
    consumer text not null,
    event_id uuid not null,
    topic text not null,
    payload jsonb not null default '{}'::jsonb,
    status text not null default 'processing',
    received_at timestamptz not null default now(),
    processed_at timestamptz,
    last_error text,
    constraint message_inbox_natural_key unique (consumer, event_id),
    constraint ck_message_inbox_status check (status = any (array['processing'::text, 'processed'::text, 'failed'::text])),
    constraint ck_message_inbox_payload check (jsonb_typeof(payload) = 'object'::text)
);

create index ix_message_inbox_processed on career.message_inbox (processed_at)
    where status = 'processed'::text;

create function career.message_inbox_claim(
    p_consumer text,
    p_event_id uuid,
    p_topic text,
    p_payload jsonb default '{}'::jsonb,
    p_now timestamptz default now()
)
    returns boolean
    language sql
    volatile
    set search_path to ''
    as $$
    with inserted as (
        insert into career.message_inbox (consumer, event_id, topic, payload, received_at)
        values (p_consumer, p_event_id, p_topic, coalesce(p_payload, '{}'::jsonb), coalesce(p_now, now()))
        on conflict (consumer, event_id) do nothing
        returning id
    )
    select exists(select 1 from inserted);
$$;

create function career.message_inbox_complete(
    p_consumer text,
    p_event_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update career.message_inbox
       set status = 'processed'::text,
           processed_at = p_now,
           last_error = null
     where consumer = p_consumer
       and event_id = p_event_id;
$$;

create function career.message_inbox_fail(
    p_consumer text,
    p_event_id uuid,
    p_error text
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update career.message_inbox
       set status = 'failed'::text,
           last_error = p_error
     where consumer = p_consumer
       and event_id = p_event_id;
$$;

revoke execute on function career.message_inbox_claim(text, uuid, text, jsonb, timestamptz) from public;
grant execute on function career.message_inbox_claim(text, uuid, text, jsonb, timestamptz) to career_app;
revoke execute on function career.message_inbox_complete(text, uuid, timestamptz) from public;
grant execute on function career.message_inbox_complete(text, uuid, timestamptz) to career_app;
revoke execute on function career.message_inbox_fail(text, uuid, text) from public;
grant execute on function career.message_inbox_fail(text, uuid, text) to career_app;

-- ---------------------------------------------------------------------------
-- Local read projections (decoupled from `core` learning database)
-- ---------------------------------------------------------------------------

create table career.practice_summary_projections (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null,
    solved_count integer not null default 0,
    accepted_submissions integer not null default 0,
    patterns jsonb not null default '{}'::jsonb,
    last_submission_at timestamptz,
    source_event_id uuid,
    updated_at timestamptz not null default now(),
    constraint practice_summary_projections_natural_key unique (learner_id),
    constraint ck_practice_summary_projections_counts check (solved_count >= 0 and accepted_submissions >= 0),
    constraint ck_practice_summary_projections_patterns check (jsonb_typeof(patterns) = 'object'::text)
);

create table career.lesson_catalog_projections (
    id uuid primary key default gen_random_uuid(),
    lesson_id text not null,
    version text not null,
    topic text not null,
    category text not null,
    difficulty varchar(16) not null,
    titles jsonb not null default '{}'::jsonb,
    status varchar(16) not null default 'published'::varchar,
    source_event_id uuid,
    updated_at timestamptz not null default now(),
    constraint lesson_catalog_projections_natural_key unique (lesson_id),
    constraint ck_lesson_catalog_projections_status check (status = any (array['published'::varchar, 'superseded'::varchar])),
    constraint ck_lesson_catalog_projections_titles check (jsonb_typeof(titles) = 'object'::text)
);

create index ix_lesson_catalog_projections_topic on career.lesson_catalog_projections (topic);

-- ---------------------------------------------------------------------------
-- Forced Row-Level Security & Grants for career_app and career_readonly
-- ---------------------------------------------------------------------------

alter table career.career_experience_items enable row level security;
alter table career.career_experience_items force row level security;
revoke all on table career.career_experience_items from public;
grant select, insert, update, delete on table career.career_experience_items to career_app;
grant select on table career.career_experience_items to career_readonly;
create policy career_experience_items_career_app_all on career.career_experience_items for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy career_experience_items_career_readonly_select on career.career_experience_items for select to career_readonly using (current_user = 'career_readonly');

alter table career.career_review_decisions enable row level security;
alter table career.career_review_decisions force row level security;
revoke all on table career.career_review_decisions from public;
grant select, insert, update, delete on table career.career_review_decisions to career_app;
grant select on table career.career_review_decisions to career_readonly;
create policy career_review_decisions_career_app_all on career.career_review_decisions for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy career_review_decisions_career_readonly_select on career.career_review_decisions for select to career_readonly using (current_user = 'career_readonly');

alter table career.career_reviewers enable row level security;
alter table career.career_reviewers force row level security;
revoke all on table career.career_reviewers from public;
grant select, insert, update, delete on table career.career_reviewers to career_app;
grant select on table career.career_reviewers to career_readonly;
create policy career_reviewers_career_app_all on career.career_reviewers for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy career_reviewers_career_readonly_select on career.career_reviewers for select to career_readonly using (current_user = 'career_readonly');

alter table career.projects enable row level security;
alter table career.projects force row level security;
revoke all on table career.projects from public;
grant select, insert, update, delete on table career.projects to career_app;
grant select on table career.projects to career_readonly;
create policy projects_career_app_all on career.projects for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy projects_career_readonly_select on career.projects for select to career_readonly using (current_user = 'career_readonly');

alter table career.project_check_documents enable row level security;
alter table career.project_check_documents force row level security;
revoke all on table career.project_check_documents from public;
grant select, insert, update, delete on table career.project_check_documents to career_app;
grant select on table career.project_check_documents to career_readonly;
create policy project_check_documents_career_app_all on career.project_check_documents for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy project_check_documents_career_readonly_select on career.project_check_documents for select to career_readonly using (current_user = 'career_readonly');

alter table career.project_ci_runs enable row level security;
alter table career.project_ci_runs force row level security;
revoke all on table career.project_ci_runs from public;
grant select, insert, update, delete on table career.project_ci_runs to career_app;
grant select on table career.project_ci_runs to career_readonly;
create policy project_ci_runs_career_app_all on career.project_ci_runs for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy project_ci_runs_career_readonly_select on career.project_ci_runs for select to career_readonly using (current_user = 'career_readonly');

alter table career.project_concepts enable row level security;
alter table career.project_concepts force row level security;
revoke all on table career.project_concepts from public;
grant select, insert, update, delete on table career.project_concepts to career_app;
grant select on table career.project_concepts to career_readonly;
create policy project_concepts_career_app_all on career.project_concepts for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy project_concepts_career_readonly_select on career.project_concepts for select to career_readonly using (current_user = 'career_readonly');

alter table career.project_evidence enable row level security;
alter table career.project_evidence force row level security;
revoke all on table career.project_evidence from public;
grant select, insert, update, delete on table career.project_evidence to career_app;
grant select on table career.project_evidence to career_readonly;
create policy project_evidence_career_app_all on career.project_evidence for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy project_evidence_career_readonly_select on career.project_evidence for select to career_readonly using (current_user = 'career_readonly');

alter table career.project_probe_runs enable row level security;
alter table career.project_probe_runs force row level security;
revoke all on table career.project_probe_runs from public;
grant select, insert, update, delete on table career.project_probe_runs to career_app;
grant select on table career.project_probe_runs to career_readonly;
create policy project_probe_runs_career_app_all on career.project_probe_runs for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy project_probe_runs_career_readonly_select on career.project_probe_runs for select to career_readonly using (current_user = 'career_readonly');

alter table career.project_proofs enable row level security;
alter table career.project_proofs force row level security;
revoke all on table career.project_proofs from public;
grant select, insert, update, delete on table career.project_proofs to career_app;
grant select on table career.project_proofs to career_readonly;
create policy project_proofs_career_app_all on career.project_proofs for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy project_proofs_career_readonly_select on career.project_proofs for select to career_readonly using (current_user = 'career_readonly');

alter table career.relay_devices enable row level security;
alter table career.relay_devices force row level security;
revoke all on table career.relay_devices from public;
grant select, insert, update, delete on table career.relay_devices to career_app;
grant select on table career.relay_devices to career_readonly;
create policy relay_devices_career_app_all on career.relay_devices for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy relay_devices_career_readonly_select on career.relay_devices for select to career_readonly using (current_user = 'career_readonly');

alter table career.relay_events enable row level security;
alter table career.relay_events force row level security;
revoke all on table career.relay_events from public;
grant select, insert, update, delete on table career.relay_events to career_app;
grant select on table career.relay_events to career_readonly;
create policy relay_events_career_app_all on career.relay_events for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy relay_events_career_readonly_select on career.relay_events for select to career_readonly using (current_user = 'career_readonly');

alter table career.relay_lab_states enable row level security;
alter table career.relay_lab_states force row level security;
revoke all on table career.relay_lab_states from public;
grant select, insert, update, delete on table career.relay_lab_states to career_app;
grant select on table career.relay_lab_states to career_readonly;
create policy relay_lab_states_career_app_all on career.relay_lab_states for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy relay_lab_states_career_readonly_select on career.relay_lab_states for select to career_readonly using (current_user = 'career_readonly');

alter table career.relay_lab_submissions enable row level security;
alter table career.relay_lab_submissions force row level security;
revoke all on table career.relay_lab_submissions from public;
grant select, insert, update, delete on table career.relay_lab_submissions to career_app;
grant select on table career.relay_lab_submissions to career_readonly;
create policy relay_lab_submissions_career_app_all on career.relay_lab_submissions for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy relay_lab_submissions_career_readonly_select on career.relay_lab_submissions for select to career_readonly using (current_user = 'career_readonly');

alter table career.relay_pair_codes enable row level security;
alter table career.relay_pair_codes force row level security;
revoke all on table career.relay_pair_codes from public;
grant select, insert, update, delete on table career.relay_pair_codes to career_app;
grant select on table career.relay_pair_codes to career_readonly;
create policy relay_pair_codes_career_app_all on career.relay_pair_codes for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy relay_pair_codes_career_readonly_select on career.relay_pair_codes for select to career_readonly using (current_user = 'career_readonly');

alter table career.relay_lab_events enable row level security;
alter table career.relay_lab_events force row level security;
revoke all on table career.relay_lab_events from public;
grant select, insert, update, delete on table career.relay_lab_events to career_app;
grant select on table career.relay_lab_events to career_readonly;
create policy relay_lab_events_career_app_all on career.relay_lab_events for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy relay_lab_events_career_readonly_select on career.relay_lab_events for select to career_readonly using (current_user = 'career_readonly');

alter table career.inbox_claims enable row level security;
alter table career.inbox_claims force row level security;
revoke all on table career.inbox_claims from public;
grant select, insert, update, delete on table career.inbox_claims to career_app;
grant select on table career.inbox_claims to career_readonly;
create policy inbox_claims_career_app_all on career.inbox_claims for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy inbox_claims_career_readonly_select on career.inbox_claims for select to career_readonly using (current_user = 'career_readonly');

alter table career.rate_windows enable row level security;
alter table career.rate_windows force row level security;
revoke all on table career.rate_windows from public;
grant select, insert, update, delete on table career.rate_windows to career_app;
grant select on table career.rate_windows to career_readonly;
create policy rate_windows_career_app_all on career.rate_windows for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy rate_windows_career_readonly_select on career.rate_windows for select to career_readonly using (current_user = 'career_readonly');

alter table career.http_security_rate_windows enable row level security;
alter table career.http_security_rate_windows force row level security;
revoke all on table career.http_security_rate_windows from public;
grant select, insert, update, delete on table career.http_security_rate_windows to career_app;
grant select on table career.http_security_rate_windows to career_readonly;
create policy http_security_rate_windows_career_app_all on career.http_security_rate_windows for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy http_security_rate_windows_career_readonly_select on career.http_security_rate_windows for select to career_readonly using (current_user = 'career_readonly');

alter table career.queue enable row level security;
alter table career.queue force row level security;
revoke all on table career.queue from public;
grant select, insert, update, delete on table career.queue to career_app;
grant select on table career.queue to career_readonly;
create policy queue_career_app_all on career.queue for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy queue_career_readonly_select on career.queue for select to career_readonly using (current_user = 'career_readonly');

alter table career.jobs enable row level security;
alter table career.jobs force row level security;
revoke all on table career.jobs from public;
grant select, insert, update, delete on table career.jobs to career_app;
grant select on table career.jobs to career_readonly;
create policy jobs_career_app_all on career.jobs for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy jobs_career_readonly_select on career.jobs for select to career_readonly using (current_user = 'career_readonly');

alter table career.job_effects enable row level security;
alter table career.job_effects force row level security;
revoke all on table career.job_effects from public;
grant select, insert, update, delete on table career.job_effects to career_app;
grant select on table career.job_effects to career_readonly;
create policy job_effects_career_app_all on career.job_effects for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy job_effects_career_readonly_select on career.job_effects for select to career_readonly using (current_user = 'career_readonly');

alter table career.message_outbox enable row level security;
alter table career.message_outbox force row level security;
revoke all on table career.message_outbox from public;
grant select, insert, update, delete on table career.message_outbox to career_app;
grant select on table career.message_outbox to career_readonly;
create policy message_outbox_career_app_all on career.message_outbox for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy message_outbox_career_readonly_select on career.message_outbox for select to career_readonly using (current_user = 'career_readonly');

alter table career.message_inbox enable row level security;
alter table career.message_inbox force row level security;
revoke all on table career.message_inbox from public;
grant select, insert, update, delete on table career.message_inbox to career_app;
grant select on table career.message_inbox to career_readonly;
create policy message_inbox_career_app_all on career.message_inbox for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy message_inbox_career_readonly_select on career.message_inbox for select to career_readonly using (current_user = 'career_readonly');

alter table career.practice_summary_projections enable row level security;
alter table career.practice_summary_projections force row level security;
revoke all on table career.practice_summary_projections from public;
grant select, insert, update, delete on table career.practice_summary_projections to career_app;
grant select on table career.practice_summary_projections to career_readonly;
create policy practice_summary_projections_career_app_all on career.practice_summary_projections for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy practice_summary_projections_career_readonly_select on career.practice_summary_projections for select to career_readonly using (current_user = 'career_readonly');

alter table career.lesson_catalog_projections enable row level security;
alter table career.lesson_catalog_projections force row level security;
revoke all on table career.lesson_catalog_projections from public;
grant select, insert, update, delete on table career.lesson_catalog_projections to career_app;
grant select on table career.lesson_catalog_projections to career_readonly;
create policy lesson_catalog_projections_career_app_all on career.lesson_catalog_projections for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy lesson_catalog_projections_career_readonly_select on career.lesson_catalog_projections for select to career_readonly using (current_user = 'career_readonly');
