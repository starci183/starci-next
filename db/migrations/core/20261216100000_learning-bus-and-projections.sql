-- Forward migration for the `core` (`learning`) database (`schema: public`, role: `app_be`).
-- Adds durable job queue (`queue`, `jobs`, `job_effects`), transactional outbox/inbox
-- (`message_outbox`, `message_inbox`), SQL functions, and local `learner_entitlement_projections`
-- so `learning` never queries `commerce.entitlements` across database boundaries.

-- ---------------------------------------------------------------------------
-- Durable job queue (queue, jobs, job_effects) + functions
-- ---------------------------------------------------------------------------

create table public.queue (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    paused boolean not null default false,
    concurrency integer not null default 1,
    updated_at timestamptz not null default now(),
    constraint queue_natural_key unique (name),
    constraint ck_queue_concurrency check (concurrency > 0)
);

create table public.jobs (
    id uuid primary key default gen_random_uuid(),
    queue_name text not null,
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

create index ix_jobs_queue_name on public.jobs (queue_name);
create index ix_jobs_queue_ready on public.jobs (queue_name, priority desc, run_at asc, created_at asc)
    where status = 'queued'::text;
create index ix_jobs_running_lock on public.jobs (locked_until)
    where status = 'running'::text;
create unique index ux_jobs_active_dedupe on public.jobs (queue_name, kind, dedupe_key)
    where dedupe_key is not null and status = any (array['queued'::text, 'running'::text]);

create table public.job_effects (
    id uuid primary key default gen_random_uuid(),
    job_id uuid not null references public.jobs (id) on delete cascade,
    effect_key text not null,
    result jsonb not null default '{}'::jsonb,
    recorded_at timestamptz not null default now(),
    constraint job_effects_natural_key unique (job_id, effect_key),
    constraint ck_job_effects_result check (jsonb_typeof(result) = 'object'::text)
);

create index ix_job_effects_job on public.job_effects (job_id);

create function public.job_enqueue(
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
    insert into public.queue (name)
    values (p_queue_name)
    on conflict (name) do nothing;

    insert into public.jobs (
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

create function public.job_claim(
    p_queue_name text,
    p_worker text,
    p_batch_size integer,
    p_lease_seconds integer,
    p_now timestamptz default now()
)
    returns setof public.jobs
    language sql
    volatile
    set search_path to ''
    as $$
    with picked as (
        select j.id
          from public.jobs as j
          join public.queue as q on q.name = j.queue_name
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
    update public.jobs as j
       set status = 'running'::text,
           locked_by = p_worker,
           locked_until = p_now + make_interval(secs => greatest(p_lease_seconds, 1)),
           attempts = j.attempts + 1,
           updated_at = p_now
      from picked
     where j.id = picked.id
    returning j.*;
$$;

create function public.job_complete(
    p_job_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update public.jobs
       set status = 'completed'::text,
           completed_at = p_now,
           locked_until = null,
           locked_by = null,
           last_error = null,
           updated_at = p_now
     where id = p_job_id;
$$;

create function public.job_fail(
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
    update public.jobs
       set status = case when attempts >= max_attempts then 'dead'::text else 'queued'::text end,
           run_at = coalesce(p_retry_at, p_now),
           locked_until = null,
           locked_by = null,
           last_error = p_error,
           updated_at = p_now
     where id = p_job_id;
$$;

create function public.job_prune(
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
          from public.jobs
         where status = any (array['completed'::text, 'dead'::text])
           and updated_at < p_before
         order by updated_at asc
         limit greatest(p_limit, 0)
         for update skip locked
    ), deleted as (
        delete from public.jobs as j
         using doomed
         where j.id = doomed.id
        returning j.id
    )
    select count(*)::integer from deleted;
$$;

revoke execute on function public.job_enqueue(text, text, jsonb, text, integer, integer, timestamptz) from public;
grant execute on function public.job_enqueue(text, text, jsonb, text, integer, integer, timestamptz) to app_be;
revoke execute on function public.job_claim(text, text, integer, integer, timestamptz) from public;
grant execute on function public.job_claim(text, text, integer, integer, timestamptz) to app_be;
revoke execute on function public.job_complete(uuid, timestamptz) from public;
grant execute on function public.job_complete(uuid, timestamptz) to app_be;
revoke execute on function public.job_fail(uuid, text, timestamptz, timestamptz) from public;
grant execute on function public.job_fail(uuid, text, timestamptz, timestamptz) to app_be;
revoke execute on function public.job_prune(timestamptz, integer) from public;
grant execute on function public.job_prune(timestamptz, integer) to app_be;

-- ---------------------------------------------------------------------------
-- Transactional message_outbox + functions
-- ---------------------------------------------------------------------------

create table public.message_outbox (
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

create index ix_message_outbox_ready on public.message_outbox (available_at, created_at)
    where status = 'pending'::text;
create index ix_message_outbox_locked on public.message_outbox (locked_until)
    where status = 'publishing'::text;
create index ix_message_outbox_published on public.message_outbox (published_at)
    where status = 'published'::text;

create function public.message_outbox_enqueue(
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
    insert into public.message_outbox (
        event_id, topic, routing_key, aggregate_type, aggregate_id, payload, headers, available_at
    )
    values (
        p_event_id, p_topic, p_routing_key, p_aggregate_type, p_aggregate_id, p_payload, coalesce(p_headers, '{}'::jsonb), coalesce(p_available_at, now())
    )
    on conflict (event_id) do update set event_id = excluded.event_id
    returning id;
$$;

create function public.message_outbox_claim(
    p_worker text,
    p_batch_size integer,
    p_lease_seconds integer,
    p_now timestamptz default now()
)
    returns setof public.message_outbox
    language sql
    volatile
    set search_path to ''
    as $$
    with picked as (
        select id
          from public.message_outbox
         where (status = 'pending'::text and available_at <= p_now)
            or (status = 'publishing'::text and locked_until <= p_now)
         order by available_at asc, created_at asc
         limit greatest(p_batch_size, 0)
         for update skip locked
    )
    update public.message_outbox as m
       set status = 'publishing'::text,
           locked_by = p_worker,
           locked_until = p_now + make_interval(secs => greatest(p_lease_seconds, 1)),
           attempts = m.attempts + 1,
           updated_at = p_now
      from picked
     where m.id = picked.id
    returning m.*;
$$;

create function public.message_outbox_mark_published(
    p_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update public.message_outbox
       set status = 'published'::text,
           published_at = p_now,
           locked_until = null,
           locked_by = null,
           last_error = null,
           updated_at = p_now
     where id = p_id;
$$;

create function public.message_outbox_fail(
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
    update public.message_outbox
       set status = case when p_dead then 'dead'::text else 'pending'::text end,
           available_at = coalesce(p_retry_at, p_now),
           locked_until = null,
           locked_by = null,
           last_error = p_error,
           updated_at = p_now
     where id = p_id;
$$;

create function public.message_outbox_prune(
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
          from public.message_outbox
         where status = 'published'::text
           and published_at < p_before
         order by published_at asc
         limit greatest(p_limit, 0)
         for update skip locked
    ), deleted as (
        delete from public.message_outbox as m
         using doomed
         where m.id = doomed.id
        returning m.id
    )
    select count(*)::integer from deleted;
$$;

revoke execute on function public.message_outbox_enqueue(uuid, text, text, text, text, jsonb, jsonb, timestamptz) from public;
grant execute on function public.message_outbox_enqueue(uuid, text, text, text, text, jsonb, jsonb, timestamptz) to app_be;
revoke execute on function public.message_outbox_claim(text, integer, integer, timestamptz) from public;
grant execute on function public.message_outbox_claim(text, integer, integer, timestamptz) to app_be;
revoke execute on function public.message_outbox_mark_published(uuid, timestamptz) from public;
grant execute on function public.message_outbox_mark_published(uuid, timestamptz) to app_be;
revoke execute on function public.message_outbox_fail(uuid, text, timestamptz, boolean, timestamptz) from public;
grant execute on function public.message_outbox_fail(uuid, text, timestamptz, boolean, timestamptz) to app_be;
revoke execute on function public.message_outbox_prune(timestamptz, integer) from public;
grant execute on function public.message_outbox_prune(timestamptz, integer) to app_be;

-- ---------------------------------------------------------------------------
-- Transactional message_inbox + functions
-- ---------------------------------------------------------------------------

create table public.message_inbox (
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

create index ix_message_inbox_processed on public.message_inbox (processed_at)
    where status = 'processed'::text;

create function public.message_inbox_claim(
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
        insert into public.message_inbox (consumer, event_id, topic, payload, received_at)
        values (p_consumer, p_event_id, p_topic, coalesce(p_payload, '{}'::jsonb), coalesce(p_now, now()))
        on conflict (consumer, event_id) do nothing
        returning id
    )
    select exists(select 1 from inserted);
$$;

create function public.message_inbox_complete(
    p_consumer text,
    p_event_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update public.message_inbox
       set status = 'processed'::text,
           processed_at = p_now,
           last_error = null
     where consumer = p_consumer
       and event_id = p_event_id;
$$;

create function public.message_inbox_fail(
    p_consumer text,
    p_event_id uuid,
    p_error text
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update public.message_inbox
       set status = 'failed'::text,
           last_error = p_error
     where consumer = p_consumer
       and event_id = p_event_id;
$$;

revoke execute on function public.message_inbox_claim(text, uuid, text, jsonb, timestamptz) from public;
grant execute on function public.message_inbox_claim(text, uuid, text, jsonb, timestamptz) to app_be;
revoke execute on function public.message_inbox_complete(text, uuid, timestamptz) from public;
grant execute on function public.message_inbox_complete(text, uuid, timestamptz) to app_be;
revoke execute on function public.message_inbox_fail(text, uuid, text) from public;
grant execute on function public.message_inbox_fail(text, uuid, text) to app_be;

-- ---------------------------------------------------------------------------
-- Local read projection: learner_entitlement_projections
-- ---------------------------------------------------------------------------

create table public.learner_entitlement_projections (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null,
    premium_until timestamptz not null,
    source_event_id uuid,
    updated_at timestamptz not null default now(),
    constraint learner_entitlement_projections_natural_key unique (learner_id),
    constraint ck_learner_entitlement_projections_premium_until check (premium_until > '-infinity'::timestamptz)
);

-- ---------------------------------------------------------------------------
-- Forced Row-Level Security & Grants for app_be
-- ---------------------------------------------------------------------------

alter table public.queue enable row level security;
alter table public.queue force row level security;
revoke all on table public.queue from public;
grant select, insert, update, delete on table public.queue to app_be;
create policy queue_app_be_all on public.queue for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');

alter table public.jobs enable row level security;
alter table public.jobs force row level security;
revoke all on table public.jobs from public;
grant select, insert, update, delete on table public.jobs to app_be;
create policy jobs_app_be_all on public.jobs for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');

alter table public.job_effects enable row level security;
alter table public.job_effects force row level security;
revoke all on table public.job_effects from public;
grant select, insert, update, delete on table public.job_effects to app_be;
create policy job_effects_app_be_all on public.job_effects for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');

alter table public.message_outbox enable row level security;
alter table public.message_outbox force row level security;
revoke all on table public.message_outbox from public;
grant select, insert, update, delete on table public.message_outbox to app_be;
create policy message_outbox_app_be_all on public.message_outbox for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');

alter table public.message_inbox enable row level security;
alter table public.message_inbox force row level security;
revoke all on table public.message_inbox from public;
grant select, insert, update, delete on table public.message_inbox to app_be;
create policy message_inbox_app_be_all on public.message_inbox for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');

alter table public.learner_entitlement_projections enable row level security;
alter table public.learner_entitlement_projections force row level security;
revoke all on table public.learner_entitlement_projections from public;
grant select, insert, update, delete on table public.learner_entitlement_projections to app_be;
create policy learner_entitlement_projections_app_be_all on public.learner_entitlement_projections for all to app_be using (current_user = 'app_be') with check (current_user = 'app_be');
