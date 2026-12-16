-- Isolated baseline for the `commerce` database (`schema: commerce`).
-- Owns: purchase (purchases, purchase_events, purchase_order_codes), entitlement (entitlements),
--       inbox_claims, rate_windows (+ http_security_rate_windows), queue/jobs/job_effects + functions,
--       and transactional message_outbox + functions.
-- Zero cross-schema foreign keys or SQL references; UUID primary keys; indexed foreign keys;
-- forced row-level security for `commerce_app` and `commerce_readonly`.

create schema if not exists commerce;

alter role commerce_app login noinherit nocreatedb nocreaterole;
alter role commerce_readonly login noinherit nocreatedb nocreaterole;

revoke all on schema commerce from public;
grant all on schema commerce to commerce_owner, commerce_migrator;
grant usage on schema commerce to commerce_app, commerce_readonly;

-- ---------------------------------------------------------------------------
-- Purchase tables & sequence
-- ---------------------------------------------------------------------------

create sequence commerce.purchase_order_codes
    start with 1
    increment by 1
    no minvalue
    no maxvalue
    cache 1;

grant usage, select, update on sequence commerce.purchase_order_codes to commerce_app;
grant usage, select on sequence commerce.purchase_order_codes to commerce_readonly;

create table commerce.purchases (
    id uuid primary key default gen_random_uuid(),
    purchase_id uuid not null default gen_random_uuid(),
    learner_id uuid not null,
    plan text not null,
    amount_vnd integer not null,
    currency text not null,
    rail text not null,
    order_code text not null,
    provider_ref text,
    status text not null,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    expires_at timestamptz not null,
    confirmed_at timestamptz,
    constraint purchases_natural_key unique (purchase_id),
    constraint ck_purchases_amount check (amount_vnd > 0),
    constraint ck_purchases_confirmed check ((status = any (array['paid'::text, 'voided'::text])) = (confirmed_at is not null)),
    constraint ck_purchases_currency check (currency = 'VND'::text),
    constraint ck_purchases_status check (status = any (array['pending'::text, 'paid'::text, 'failed'::text, 'canceled'::text, 'expired'::text, 'voided'::text]))
);

create index ix_purchases_learner on commerce.purchases (learner_id, created_at desc);
create unique index ux_purchases_rail_order on commerce.purchases (rail, order_code);
create unique index ux_purchases_rail_provider_ref on commerce.purchases (rail, provider_ref)
    where provider_ref is not null;

create table commerce.purchase_events (
    id uuid primary key default gen_random_uuid(),
    event_id uuid not null default gen_random_uuid(),
    purchase_id uuid references commerce.purchases (purchase_id),
    kind text not null,
    rail text not null,
    provider_ref text,
    created_at timestamptz not null,
    order_code text,
    amount_vnd integer,
    currency text,
    reason text,
    constraint purchase_events_natural_key unique (event_id),
    constraint ck_purchase_events_kind check (kind = any (array['paid'::text, 'late-paid'::text, 'canceled'::text, 'expired'::text, 'checkout-refused'::text, 'confirmation-refused'::text, 'payment-voided'::text, 'premium-revoked'::text])),
    constraint ck_purchase_events_reason check ((kind = any (array['confirmation-refused'::text, 'payment-voided'::text])) = (reason is not null)),
    constraint ck_purchase_events_subject check (purchase_id is not null or kind = any (array['confirmation-refused'::text, 'payment-voided'::text]))
);

create index ix_purchase_events_purchase on commerce.purchase_events (purchase_id, created_at);
create unique index ux_purchase_events_refusal on commerce.purchase_events (rail, provider_ref, kind, reason)
    where kind = any (array['confirmation-refused'::text, 'payment-voided'::text]);

-- ---------------------------------------------------------------------------
-- Entitlement tables
-- ---------------------------------------------------------------------------

create table commerce.entitlements (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null,
    premium_until timestamptz not null,
    updated_at timestamptz not null,
    constraint entitlements_natural_key unique (learner_id),
    constraint ck_entitlements_premium_until check (premium_until > '-infinity'::timestamptz)
);

-- ---------------------------------------------------------------------------
-- Platform: inbox_claims & rate_windows
-- ---------------------------------------------------------------------------

create table commerce.inbox_claims (
    id uuid primary key default gen_random_uuid(),
    source varchar(200) not null,
    event_id varchar(200) not null,
    claimed_at timestamptz not null,
    request_fingerprint varchar(64),
    outcome jsonb,
    constraint inbox_claims_natural_key unique (source, event_id)
);

create index inbox_claims_client_retention_idx on commerce.inbox_claims (claimed_at, source, event_id)
    where (source::text like 'client:%'::text) and request_fingerprint is not null and outcome is not null;

create table commerce.rate_windows (
    id uuid primary key default gen_random_uuid(),
    key varchar(128) not null,
    hits integer not null,
    reset_at timestamptz not null,
    constraint rate_windows_natural_key unique (key),
    constraint ck_rate_windows_hits check (hits > 0)
);

create index ix_rate_windows_reset_at on commerce.rate_windows (reset_at);

create table commerce.http_security_rate_windows (
    id uuid primary key default gen_random_uuid(),
    key varchar(128) not null,
    hits integer not null,
    reset_at timestamptz not null,
    constraint http_security_rate_windows_natural_key unique (key),
    constraint ck_http_security_rate_windows_hits check (hits > 0)
);

create index ix_http_security_rate_windows_reset_at on commerce.http_security_rate_windows (reset_at);

-- ---------------------------------------------------------------------------
-- Platform: durable job queue (queue, jobs, job_effects) + functions
-- ---------------------------------------------------------------------------

create table commerce.queue (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    paused boolean not null default false,
    concurrency integer not null default 1,
    updated_at timestamptz not null default now(),
    constraint queue_natural_key unique (name),
    constraint ck_queue_concurrency check (concurrency > 0)
);

create table commerce.jobs (
    id uuid primary key default gen_random_uuid(),
    queue_name text not null references commerce.queue (name),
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

create index ix_jobs_queue_name on commerce.jobs (queue_name);
create index ix_jobs_queue_ready on commerce.jobs (queue_name, priority desc, run_at asc, created_at asc)
    where status = 'queued'::text;
create index ix_jobs_running_lock on commerce.jobs (locked_until)
    where status = 'running'::text;
create unique index ux_jobs_active_dedupe on commerce.jobs (queue_name, kind, dedupe_key)
    where dedupe_key is not null and status = any (array['queued'::text, 'running'::text]);

create table commerce.job_effects (
    id uuid primary key default gen_random_uuid(),
    job_id uuid not null references commerce.jobs (id) on delete cascade,
    effect_key text not null,
    result jsonb not null default '{}'::jsonb,
    recorded_at timestamptz not null default now(),
    constraint job_effects_natural_key unique (job_id, effect_key),
    constraint ck_job_effects_result check (jsonb_typeof(result) = 'object'::text)
);

create index ix_job_effects_job on commerce.job_effects (job_id);

create function commerce.job_enqueue(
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
    insert into commerce.queue (name)
    values (p_queue_name)
    on conflict (name) do nothing;

    insert into commerce.jobs (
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

create function commerce.job_claim(
    p_queue_name text,
    p_worker text,
    p_batch_size integer,
    p_lease_seconds integer,
    p_now timestamptz default now()
)
    returns setof commerce.jobs
    language sql
    volatile
    set search_path to ''
    as $$
    with picked as (
        select j.id
          from commerce.jobs as j
          join commerce.queue as q on q.name = j.queue_name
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
    update commerce.jobs as j
       set status = 'running'::text,
           locked_by = p_worker,
           locked_until = p_now + make_interval(secs => greatest(p_lease_seconds, 1)),
           attempts = j.attempts + 1,
           updated_at = p_now
      from picked
     where j.id = picked.id
    returning j.*;
$$;

create function commerce.job_complete(
    p_job_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update commerce.jobs
       set status = 'completed'::text,
           completed_at = p_now,
           locked_until = null,
           locked_by = null,
           last_error = null,
           updated_at = p_now
     where id = p_job_id;
$$;

create function commerce.job_fail(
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
    update commerce.jobs
       set status = case when attempts >= max_attempts then 'dead'::text else 'queued'::text end,
           run_at = coalesce(p_retry_at, p_now),
           locked_until = null,
           locked_by = null,
           last_error = p_error,
           updated_at = p_now
     where id = p_job_id;
$$;

create function commerce.job_prune(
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
          from commerce.jobs
         where status = any (array['completed'::text, 'dead'::text])
           and updated_at < p_before
         order by updated_at asc
         limit greatest(p_limit, 0)
         for update skip locked
    ), deleted as (
        delete from commerce.jobs as j
         using doomed
         where j.id = doomed.id
        returning j.id
    )
    select count(*)::integer from deleted;
$$;

revoke execute on function commerce.job_enqueue(text, text, jsonb, text, integer, integer, timestamptz) from public;
grant execute on function commerce.job_enqueue(text, text, jsonb, text, integer, integer, timestamptz) to commerce_app;
revoke execute on function commerce.job_claim(text, text, integer, integer, timestamptz) from public;
grant execute on function commerce.job_claim(text, text, integer, integer, timestamptz) to commerce_app;
revoke execute on function commerce.job_complete(uuid, timestamptz) from public;
grant execute on function commerce.job_complete(uuid, timestamptz) to commerce_app;
revoke execute on function commerce.job_fail(uuid, text, timestamptz, timestamptz) from public;
grant execute on function commerce.job_fail(uuid, text, timestamptz, timestamptz) to commerce_app;
revoke execute on function commerce.job_prune(timestamptz, integer) from public;
grant execute on function commerce.job_prune(timestamptz, integer) to commerce_app;

-- ---------------------------------------------------------------------------
-- Platform: transactional message_outbox + functions
-- ---------------------------------------------------------------------------

create table commerce.message_outbox (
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

create index ix_message_outbox_ready on commerce.message_outbox (available_at, created_at)
    where status = 'pending'::text;
create index ix_message_outbox_locked on commerce.message_outbox (locked_until)
    where status = 'publishing'::text;
create index ix_message_outbox_published on commerce.message_outbox (published_at)
    where status = 'published'::text;

create function commerce.message_outbox_enqueue(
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
    insert into commerce.message_outbox (
        event_id, topic, routing_key, aggregate_type, aggregate_id, payload, headers, available_at
    )
    values (
        p_event_id, p_topic, p_routing_key, p_aggregate_type, p_aggregate_id, p_payload, coalesce(p_headers, '{}'::jsonb), coalesce(p_available_at, now())
    )
    on conflict (event_id) do update set event_id = excluded.event_id
    returning id;
$$;

create function commerce.message_outbox_claim(
    p_worker text,
    p_batch_size integer,
    p_lease_seconds integer,
    p_now timestamptz default now()
)
    returns setof commerce.message_outbox
    language sql
    volatile
    set search_path to ''
    as $$
    with picked as (
        select id
          from commerce.message_outbox
         where (status = 'pending'::text and available_at <= p_now)
            or (status = 'publishing'::text and locked_until <= p_now)
         order by available_at asc, created_at asc
         limit greatest(p_batch_size, 0)
         for update skip locked
    )
    update commerce.message_outbox as m
       set status = 'publishing'::text,
           locked_by = p_worker,
           locked_until = p_now + make_interval(secs => greatest(p_lease_seconds, 1)),
           attempts = m.attempts + 1,
           updated_at = p_now
      from picked
     where m.id = picked.id
    returning m.*;
$$;

create function commerce.message_outbox_mark_published(
    p_id uuid,
    p_now timestamptz default now()
)
    returns void
    language sql
    volatile
    set search_path to ''
    as $$
    update commerce.message_outbox
       set status = 'published'::text,
           published_at = p_now,
           locked_until = null,
           locked_by = null,
           last_error = null,
           updated_at = p_now
     where id = p_id;
$$;

create function commerce.message_outbox_fail(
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
    update commerce.message_outbox
       set status = case when p_dead then 'dead'::text else 'pending'::text end,
           available_at = coalesce(p_retry_at, p_now),
           locked_until = null,
           locked_by = null,
           last_error = p_error,
           updated_at = p_now
     where id = p_id;
$$;

create function commerce.message_outbox_prune(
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
          from commerce.message_outbox
         where status = 'published'::text
           and published_at < p_before
         order by published_at asc
         limit greatest(p_limit, 0)
         for update skip locked
    ), deleted as (
        delete from commerce.message_outbox as m
         using doomed
         where m.id = doomed.id
        returning m.id
    )
    select count(*)::integer from deleted;
$$;

revoke execute on function commerce.message_outbox_enqueue(uuid, text, text, text, text, jsonb, jsonb, timestamptz) from public;
grant execute on function commerce.message_outbox_enqueue(uuid, text, text, text, text, jsonb, jsonb, timestamptz) to commerce_app;
revoke execute on function commerce.message_outbox_claim(text, integer, integer, timestamptz) from public;
grant execute on function commerce.message_outbox_claim(text, integer, integer, timestamptz) to commerce_app;
revoke execute on function commerce.message_outbox_mark_published(uuid, timestamptz) from public;
grant execute on function commerce.message_outbox_mark_published(uuid, timestamptz) to commerce_app;
revoke execute on function commerce.message_outbox_fail(uuid, text, timestamptz, boolean, timestamptz) from public;
grant execute on function commerce.message_outbox_fail(uuid, text, timestamptz, boolean, timestamptz) to commerce_app;
revoke execute on function commerce.message_outbox_prune(timestamptz, integer) from public;
grant execute on function commerce.message_outbox_prune(timestamptz, integer) to commerce_app;

-- ---------------------------------------------------------------------------
-- Forced Row-Level Security & Grants for commerce_app and commerce_readonly
-- ---------------------------------------------------------------------------

alter table commerce.purchases enable row level security;
alter table commerce.purchases force row level security;
revoke all on table commerce.purchases from public;
grant select, insert, update, delete on table commerce.purchases to commerce_app;
grant select on table commerce.purchases to commerce_readonly;
create policy purchases_commerce_app_all on commerce.purchases for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy purchases_commerce_readonly_select on commerce.purchases for select to commerce_readonly using (current_user = 'commerce_readonly');

alter table commerce.purchase_events enable row level security;
alter table commerce.purchase_events force row level security;
revoke all on table commerce.purchase_events from public;
grant select, insert, update, delete on table commerce.purchase_events to commerce_app;
grant select on table commerce.purchase_events to commerce_readonly;
create policy purchase_events_commerce_app_all on commerce.purchase_events for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy purchase_events_commerce_readonly_select on commerce.purchase_events for select to commerce_readonly using (current_user = 'commerce_readonly');

alter table commerce.entitlements enable row level security;
alter table commerce.entitlements force row level security;
revoke all on table commerce.entitlements from public;
grant select, insert, update, delete on table commerce.entitlements to commerce_app;
grant select on table commerce.entitlements to commerce_readonly;
create policy entitlements_commerce_app_all on commerce.entitlements for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy entitlements_commerce_readonly_select on commerce.entitlements for select to commerce_readonly using (current_user = 'commerce_readonly');

alter table commerce.inbox_claims enable row level security;
alter table commerce.inbox_claims force row level security;
revoke all on table commerce.inbox_claims from public;
grant select, insert, update, delete on table commerce.inbox_claims to commerce_app;
grant select on table commerce.inbox_claims to commerce_readonly;
create policy inbox_claims_commerce_app_all on commerce.inbox_claims for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy inbox_claims_commerce_readonly_select on commerce.inbox_claims for select to commerce_readonly using (current_user = 'commerce_readonly');

alter table commerce.rate_windows enable row level security;
alter table commerce.rate_windows force row level security;
revoke all on table commerce.rate_windows from public;
grant select, insert, update, delete on table commerce.rate_windows to commerce_app;
grant select on table commerce.rate_windows to commerce_readonly;
create policy rate_windows_commerce_app_all on commerce.rate_windows for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy rate_windows_commerce_readonly_select on commerce.rate_windows for select to commerce_readonly using (current_user = 'commerce_readonly');

alter table commerce.http_security_rate_windows enable row level security;
alter table commerce.http_security_rate_windows force row level security;
revoke all on table commerce.http_security_rate_windows from public;
grant select, insert, update, delete on table commerce.http_security_rate_windows to commerce_app;
grant select on table commerce.http_security_rate_windows to commerce_readonly;
create policy http_security_rate_windows_commerce_app_all on commerce.http_security_rate_windows for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy http_security_rate_windows_commerce_readonly_select on commerce.http_security_rate_windows for select to commerce_readonly using (current_user = 'commerce_readonly');

alter table commerce.queue enable row level security;
alter table commerce.queue force row level security;
revoke all on table commerce.queue from public;
grant select, insert, update, delete on table commerce.queue to commerce_app;
grant select on table commerce.queue to commerce_readonly;
create policy queue_commerce_app_all on commerce.queue for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy queue_commerce_readonly_select on commerce.queue for select to commerce_readonly using (current_user = 'commerce_readonly');

alter table commerce.jobs enable row level security;
alter table commerce.jobs force row level security;
revoke all on table commerce.jobs from public;
grant select, insert, update, delete on table commerce.jobs to commerce_app;
grant select on table commerce.jobs to commerce_readonly;
create policy jobs_commerce_app_all on commerce.jobs for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy jobs_commerce_readonly_select on commerce.jobs for select to commerce_readonly using (current_user = 'commerce_readonly');

alter table commerce.job_effects enable row level security;
alter table commerce.job_effects force row level security;
revoke all on table commerce.job_effects from public;
grant select, insert, update, delete on table commerce.job_effects to commerce_app;
grant select on table commerce.job_effects to commerce_readonly;
create policy job_effects_commerce_app_all on commerce.job_effects for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy job_effects_commerce_readonly_select on commerce.job_effects for select to commerce_readonly using (current_user = 'commerce_readonly');

alter table commerce.message_outbox enable row level security;
alter table commerce.message_outbox force row level security;
revoke all on table commerce.message_outbox from public;
grant select, insert, update, delete on table commerce.message_outbox to commerce_app;
grant select on table commerce.message_outbox to commerce_readonly;
create policy message_outbox_commerce_app_all on commerce.message_outbox for all to commerce_app using (current_user = 'commerce_app') with check (current_user = 'commerce_app');
create policy message_outbox_commerce_readonly_select on commerce.message_outbox for select to commerce_readonly using (current_user = 'commerce_readonly');
