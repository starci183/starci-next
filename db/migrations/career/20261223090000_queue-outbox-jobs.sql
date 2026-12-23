-- The queue outbox and the fenced jobs that the career worker calls (platform/queue, platform/jobs). They are the
-- objects of the harness patterns queue and fenced-job (@starci/hfs queue-outbox.sql, jobs.sql) in a schema of their own,
-- career_jobs, because this database already holds other tables named queue and jobs, which stay as they are.
create schema career_jobs;
grant usage on schema career_jobs to career_app;

create function career_jobs.set_updated_at()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
    new.updated_at = pg_catalog.now();
    return new;
end;
$$;

revoke all on function career_jobs.set_updated_at() from public;

-- The outbox of the queues: a producer's business transaction writes one row here, so the job exists exactly when
-- the change commits; the relay hands each unsent row to BullMQ on the declared Redis with the row id as the job id
-- and the correlation id of the request that wrote it.
create table career_jobs.queue (
    id uuid primary key default gen_random_uuid(),
    queue varchar(200) not null,
    payload jsonb not null,
    created_at timestamptz not null,
    sent_at timestamptz,
    correlation_id varchar(128) not null
);

create index queue_unsent_idx on career_jobs.queue (created_at, id) where sent_at is null;

alter table career_jobs.queue enable row level security;
alter table career_jobs.queue force row level security;

create policy queue_career_app_select
on career_jobs.queue for select to career_app
using (queue is not null);

create policy queue_career_app_insert
on career_jobs.queue for insert to career_app
with check (queue is not null);

create policy queue_career_app_update
on career_jobs.queue for update to career_app
using (queue is not null)
with check (queue is not null);

revoke all on table career_jobs.queue from public;
grant select, insert, update on table career_jobs.queue to career_app;

-- The outbox write, the relay's locked read of the waiting rows and its mark, called through callDbFunction of platform/database
-- (R334). The read locks the rows it returns for the caller's transaction and skips rows another relay holds.
create function career_jobs.queue_write(p_queue varchar, p_payload jsonb, p_created_at timestamptz, p_correlation_id varchar)
returns void
language sql
as $$
    insert into career_jobs.queue (queue, payload, created_at, correlation_id) values (p_queue, p_payload, p_created_at, p_correlation_id)
$$;

create function career_jobs.queue_waiting(p_batch integer)
returns table (id uuid, queue varchar, payload jsonb, "correlationId" varchar)
language sql
as $$
    select q.id, q.queue, q.payload, coalesce(q.correlation_id, q.id::text)
      from career_jobs.queue as q
     where q.sent_at is null
     order by q.created_at, q.id
     limit p_batch
       for update skip locked
$$;

create function career_jobs.queue_mark_sent(p_ids uuid[], p_sent_at timestamptz)
returns void
language sql
as $$
    update career_jobs.queue set sent_at = p_sent_at where id = any(p_ids)
$$;

revoke all on function career_jobs.queue_write(varchar, jsonb, timestamptz, varchar) from public;
grant execute on function career_jobs.queue_write(varchar, jsonb, timestamptz, varchar) to career_app;
revoke all on function career_jobs.queue_waiting(integer) from public;
grant execute on function career_jobs.queue_waiting(integer) to career_app;
revoke all on function career_jobs.queue_mark_sent(uuid[], timestamptz) from public;
grant execute on function career_jobs.queue_mark_sent(uuid[], timestamptz) to career_app;

-- The fenced jobs: one row per delivery key. A claim bumps the fencing token and every
-- other write of a worker carries the token it holds, so a worker that lost its claim
-- changes nothing. Only the career_app connection reaches it.
create table career_jobs.jobs (
    id uuid primary key default gen_random_uuid(),
    kind varchar(200) not null,
    job_key varchar(200) not null,
    status varchar(32) not null,
    current_step varchar(200),
    fencing_token bigint not null,
    claimed_by varchar(200),
    lease_expires_at timestamptz,
    payload jsonb not null,
    error text,
    failure_class varchar(16),
    parked_build varchar(200),
    parked_at timestamptz,
    alerted_at timestamptz,
    resume_count integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    constraint jobs_job_key_key unique (job_key),
    constraint jobs_status_check check (status in ('running', 'failed', 'failed_awaiting_fix', 'done')),
    constraint jobs_failure_class_check check (failure_class in ('transient', 'input', 'code', 'config')),
    constraint jobs_fencing_token_check check (fencing_token >= 1)
);

alter table career_jobs.jobs enable row level security;
alter table career_jobs.jobs force row level security;

create trigger jobs_set_updated_at
before update on career_jobs.jobs
for each row
execute function career_jobs.set_updated_at();

create policy jobs_career_app_select
on career_jobs.jobs for select to career_app
using (kind is not null);

create policy jobs_career_app_insert
on career_jobs.jobs for insert to career_app
with check (kind is not null);

create policy jobs_career_app_update
on career_jobs.jobs for update to career_app
using (kind is not null)
with check (kind is not null);

revoke all on table career_jobs.jobs from public;
grant select, insert, update on table career_jobs.jobs to career_app;

-- The claim and the guarded writes, called through callDbFunction of platform/database (R334). A claim inserts a new key with
-- token 1 or claims a failed or expired one again, bumping the token; a done job or a live claim returns no row. Every other
-- write matches only the token the caller holds, so a worker that lost its claim changes nothing and gets no row back.
create function career_jobs.job_claim(p_kind varchar, p_job_key varchar, p_worker varchar, p_lease_end timestamptz, p_payload jsonb, p_now timestamptz)
returns table (id uuid, kind varchar, fencing_token bigint, current_step varchar, payload jsonb)
language sql
as $$
    insert into career_jobs.jobs as j (kind, job_key, status, fencing_token, claimed_by, lease_expires_at, payload, created_at, updated_at)
    values (p_kind, p_job_key, 'running', 1, p_worker, p_lease_end, p_payload, p_now, p_now)
    on conflict (job_key) do update
       set fencing_token = j.fencing_token + 1, claimed_by = p_worker, lease_expires_at = p_lease_end, status = 'running', error = null, updated_at = p_now
     where j.status in ('failed', 'failed_awaiting_fix') or (j.status = 'running' and j.lease_expires_at < p_now)
    returning j.id, j.kind, j.fencing_token, j.current_step, j.payload
$$;

create function career_jobs.job_advance(p_id uuid, p_token bigint, p_step varchar, p_now timestamptz)
returns table (id uuid)
language sql
as $$
    update career_jobs.jobs as j set current_step = p_step, updated_at = p_now
     where j.id = p_id and j.fencing_token = p_token and j.status = 'running'
    returning j.id
$$;

create function career_jobs.job_complete(p_id uuid, p_token bigint, p_now timestamptz)
returns table (id uuid)
language sql
as $$
    update career_jobs.jobs as j set status = 'done', lease_expires_at = null, updated_at = p_now
     where j.id = p_id and j.fencing_token = p_token and j.status = 'running'
    returning j.id
$$;

create function career_jobs.job_fail(p_id uuid, p_token bigint, p_reason text, p_now timestamptz)
returns table (id uuid)
language sql
as $$
    update career_jobs.jobs as j set status = 'failed', error = p_reason, lease_expires_at = null, updated_at = p_now
     where j.id = p_id and j.fencing_token = p_token and j.status = 'running'
    returning j.id
$$;

revoke all on function career_jobs.job_claim(varchar, varchar, varchar, timestamptz, jsonb, timestamptz) from public;
grant execute on function career_jobs.job_claim(varchar, varchar, varchar, timestamptz, jsonb, timestamptz) to career_app;
revoke all on function career_jobs.job_advance(uuid, bigint, varchar, timestamptz) from public;
grant execute on function career_jobs.job_advance(uuid, bigint, varchar, timestamptz) to career_app;
revoke all on function career_jobs.job_complete(uuid, bigint, timestamptz) from public;
grant execute on function career_jobs.job_complete(uuid, bigint, timestamptz) to career_app;
revoke all on function career_jobs.job_fail(uuid, bigint, text, timestamptz) from public;
grant execute on function career_jobs.job_fail(uuid, bigint, text, timestamptz) to career_app;

-- Park, resume and list (BE-RESILIENCE-2). A failure a retry cannot fix parks the job as failed_awaiting_fix under the build that
-- ran it; job_park answers whether its one alert is still due. job_resume marks the parked jobs it selects (one by id, those of an
-- earlier build, or every one for the sweep, which keeps the alert raised) and answers each with its next resume number, so the
-- caller hands it back under `<job_key>:r<n>`; the claim takes a failed_awaiting_fix row again like a failed one.
create function career_jobs.job_park(p_id uuid, p_token bigint, p_class varchar, p_reason text, p_build varchar, p_now timestamptz)
returns table (alert_due boolean)
language sql
as $$
    with before as (select j.alerted_at from career_jobs.jobs as j where j.id = p_id),
    parked as (
        update career_jobs.jobs as j
           set status = 'failed_awaiting_fix', failure_class = p_class, error = p_reason, parked_build = p_build, parked_at = p_now,
               alerted_at = coalesce(j.alerted_at, p_now), lease_expires_at = null, updated_at = p_now
         where j.id = p_id and j.fencing_token = p_token and j.status = 'running'
        returning j.id
    )
    select (select b.alerted_at from before as b) is null from parked
$$;

create function career_jobs.job_resume(p_id uuid, p_build varchar, p_sweep boolean, p_now timestamptz)
returns table (id uuid, kind varchar, job_key varchar, payload jsonb, resume_count integer)
language sql
as $$
    update career_jobs.jobs as j
       set resume_count = j.resume_count + 1, alerted_at = case when p_sweep then j.alerted_at end, updated_at = p_now
     where j.status = 'failed_awaiting_fix'
       and (p_sweep or j.id = p_id or (p_build is not null and j.parked_build is distinct from p_build))
    returning j.id, j.kind, j.job_key, j.payload, j.resume_count
$$;

create function career_jobs.job_awaiting_fix()
returns table (id uuid, kind varchar, failure_class varchar, error text, parked_at timestamptz, parked_build varchar, resume_count integer)
language sql
stable
as $$
    select j.id, j.kind, j.failure_class, coalesce(j.error, ''), j.parked_at, coalesce(j.parked_build, ''), j.resume_count
      from career_jobs.jobs as j
     where j.status = 'failed_awaiting_fix'
     order by j.parked_at, j.id
$$;

revoke all on function career_jobs.job_park(uuid, bigint, varchar, text, varchar, timestamptz) from public;
grant execute on function career_jobs.job_park(uuid, bigint, varchar, text, varchar, timestamptz) to career_app;
revoke all on function career_jobs.job_resume(uuid, varchar, boolean, timestamptz) from public;
grant execute on function career_jobs.job_resume(uuid, varchar, boolean, timestamptz) to career_app;
revoke all on function career_jobs.job_awaiting_fix() from public;
grant execute on function career_jobs.job_awaiting_fix() to career_app;

create policy jobs_career_app_delete on career_jobs.jobs for delete to career_app using (status = 'done');
create policy queue_career_app_delete on career_jobs.queue for delete to career_app using (sent_at is not null);
grant delete on table career_jobs.jobs, career_jobs.queue to career_app;

-- Kind is the BullMQ queue name. A failed delivery can still be retried or resumed.
create function career_jobs.job_prune_by_kind(p_now timestamptz, p_batch integer, p_policy jsonb)
returns table (queue_rows bigint, job_rows bigint, effect_rows bigint)
language sql
as $$
    with candidates as (
        select j.id, j.job_key, j.kind
          from career_jobs.jobs as j
         where j.status = 'done'
           and j.updated_at < p_now - make_interval(days => coalesce(
               (p_policy -> 'days' ->> j.kind)::integer, (p_policy ->> 'defaultDays')::integer))
           and coalesce((p_policy -> 'days' ->> j.kind)::integer, (p_policy ->> 'defaultDays')::integer) >= 1
           and not exists (
               select 1 from career_jobs.queue as q where q.id::text = j.job_key
                and (q.sent_at is null or q.queue <> j.kind)
           )
         order by j.updated_at, j.id
         limit least(2000, greatest(0, p_batch))
         for update of j skip locked
    ), removed_queue as (
        delete from career_jobs.queue as q using candidates as c
         where q.id::text = c.job_key and q.queue = c.kind and q.sent_at is not null
         returning q.id
    ), removed_jobs as (
        delete from career_jobs.jobs as j using candidates as c
         where j.id = c.id and j.status = 'done'
         returning j.id
    )
    select (select count(*) from removed_queue), (select count(*) from removed_jobs),
           0::bigint;
$$;

revoke all on function career_jobs.job_prune_by_kind(timestamptz, integer, jsonb) from public;
grant execute on function career_jobs.job_prune_by_kind(timestamptz, integer, jsonb) to career_app;
