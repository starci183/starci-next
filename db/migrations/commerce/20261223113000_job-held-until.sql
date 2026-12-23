-- When a delivery that got no claim may come again. A row means the job is not over: another worker holds it and may have died
-- with it, or that worker failed between the refused claim and this question; no row means the job is done or parked.
create function commerce_jobs.job_held_until(p_job_key varchar)
returns table (lease_expires_at timestamptz)
language sql
stable
as $$
    select coalesce(j.lease_expires_at, j.updated_at) from commerce_jobs.jobs as j where j.job_key = p_job_key and j.status in ('running', 'failed')
$$;

revoke all on function commerce_jobs.job_held_until(varchar) from public;
grant execute on function commerce_jobs.job_held_until(varchar) to commerce_app;
