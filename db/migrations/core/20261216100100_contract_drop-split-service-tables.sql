-- Contract migration for the `core` (`learning`) database (`schema: public`).
-- Drops the tables and sequences whose ownership moved into the isolated `identity`, `commerce`,
-- and `career` databases (ordered child-before-parent so foreign keys drop cleanly without CASCADE).
-- Historical migrations in `db/migrations/core/` remain untouched.

-- Moved to `identity` database (`schema: identity`)
drop table if exists public.identity_refresh_tokens;
drop table if exists public.identity_email_tokens;
drop table if exists public.identity_attempts;
drop table if exists public.identity_sessions;
drop table if exists public.profile_learners;

-- Moved to `commerce` database (`schema: commerce`)
drop table if exists public.purchase_events;
drop table if exists public.purchases;
drop sequence if exists public.purchase_order_codes;
drop table if exists public.entitlements;

-- Moved to `career` database (`schema: career`)
drop table if exists public.career_review_decisions;
drop table if exists public.career_experience_items;
drop table if exists public.career_reviewers;

drop table if exists public.project_ci_runs;
drop table if exists public.project_concepts;
drop table if exists public.project_evidence;
drop table if exists public.project_probe_runs;
drop table if exists public.project_proofs;
drop table if exists public.project_check_documents;
drop table if exists public.projects;

drop table if exists public.relay_lab_events;
drop table if exists public.relay_lab_submissions;
drop table if exists public.relay_lab_states;
drop table if exists public.relay_pair_codes;
drop table if exists public.relay_events;
drop table if exists public.relay_devices;
