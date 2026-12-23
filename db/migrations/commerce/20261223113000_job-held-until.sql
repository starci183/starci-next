-- When the live claim on a job ends. A delivery that gets no claim asks this: a row means another worker holds the job, and
-- may have died with it, so the delivery comes again after that instant; no row means the job is done.
create function commerce_jobs.job_held_until(p_job_key varchar)
returns table (lease_expires_at timestamptz)
language sql
stable
as $$
    select j.lease_expires_at from commerce_jobs.jobs as j where j.job_key = p_job_key and j.status = 'running'
$$;

revoke all on function commerce_jobs.job_held_until(varchar) from public;
grant execute on function commerce_jobs.job_held_until(varchar) to commerce_app;
