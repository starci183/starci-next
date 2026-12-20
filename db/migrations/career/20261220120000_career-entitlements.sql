-- Forward migration for the `career` database (`schema: career`, roles: `career_app`, `career_readonly`).
-- Adds the local read projection `career_entitlement_projections` (one row per learner: the end of the learner's Premium),
-- written by career-worker from `commerce.entitlement-granted` and `commerce.entitlement-revoked`, so the relay and the
-- project capabilities answer Premium in `career` and never query `commerce.entitlements` across database boundaries.

create table career.career_entitlement_projections (
    learner_id uuid primary key,
    premium_until timestamptz not null,
    source_event_id uuid not null,
    updated_at timestamptz not null default now()
);

alter table career.career_entitlement_projections enable row level security;
alter table career.career_entitlement_projections force row level security;
revoke all on table career.career_entitlement_projections from public;
grant select, insert, update, delete on table career.career_entitlement_projections to career_app;
grant select on table career.career_entitlement_projections to career_readonly;
create policy career_entitlement_projections_career_app_all on career.career_entitlement_projections for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
create policy career_entitlement_projections_career_readonly_select on career.career_entitlement_projections for select to career_readonly using (current_user = 'career_readonly');
