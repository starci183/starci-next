-- Forward migration for the `identity` database (`schema: identity`, roles: `identity_app`, `identity_readonly`).
-- Adds the local read projection `profile_experience_projections` (one row per signed experience item), written by identity-worker from
-- `career.experience-changed`, so the CV counts and shows verified experience without asking the career database. `public_line` holds
-- text only while the item is verified and its learner shows it; a revoked item stays as a row without a line, so a late event of an
-- older revision cannot bring it back.

create table identity.profile_experience_projections (
    item_id uuid primary key,
    learner_id uuid not null,
    revision integer not null,
    state text not null,
    public_line jsonb,
    signed_at timestamptz,
    source_event_id uuid not null,
    updated_at timestamptz not null default now(),
    constraint ck_profile_experience_projections_state check (state = any (array['verified'::text, 'revoked'::text])),
    constraint ck_profile_experience_projections_public_line check (public_line is null or (state = 'verified'::text and signed_at is not null))
);

create index ix_profile_experience_projections_learner on identity.profile_experience_projections (learner_id, signed_at desc, item_id desc);

alter table identity.profile_experience_projections enable row level security;
alter table identity.profile_experience_projections force row level security;
revoke all on table identity.profile_experience_projections from public;
grant select, insert, update, delete on table identity.profile_experience_projections to identity_app;
grant select on table identity.profile_experience_projections to identity_readonly;
create policy profile_experience_projections_identity_app_all on identity.profile_experience_projections for all to identity_app using (current_user = 'identity_app') with check (current_user = 'identity_app');
create policy profile_experience_projections_identity_readonly_select on identity.profile_experience_projections for select to identity_readonly using (current_user = 'identity_readonly');
