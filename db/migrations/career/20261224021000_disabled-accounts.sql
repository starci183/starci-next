-- This database's own copy of the accounts identity announced as disabled (`identity.account-disabled`): the guard and the token lookups read
-- it on every request. A row is kept when the account stands again, so an older announcement that arrives late cannot disable it.
create table career.disabled_account_projections (
    id uuid primary key default gen_random_uuid(),
    account_id uuid not null,
    revision integer not null,
    disabled boolean not null,
    disabled_until timestamptz,
    source_event_id uuid not null,
    updated_at timestamptz not null,
    constraint disabled_account_projections_natural_key unique (account_id),
    constraint ck_disabled_account_projections_revision check (revision > 0)
);

alter table career.disabled_account_projections enable row level security;
alter table career.disabled_account_projections force row level security;
revoke all on table career.disabled_account_projections from public;
grant select, insert, update, delete on table career.disabled_account_projections to career_app;
create policy disabled_account_projections_career_app_all on career.disabled_account_projections for all to career_app using (current_user = 'career_app') with check (current_user = 'career_app');
grant select on table career.disabled_account_projections to career_readonly;
create policy disabled_account_projections_career_readonly_select on career.disabled_account_projections for select to career_readonly using (current_user = 'career_readonly');
