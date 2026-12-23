# The split of the single v0.0.13 database

Until v0.0.13 one service kept everything in schema `public`. The next release keeps identity, commerce and career in schemas of their own, in the same
PostgreSQL database; core stays in `public`. The migrations make the new tables empty. These files bring the old rows over, once per environment.

| Step | File | Where | What it does |
| --- | --- | --- | --- |
| 1 | `1-fingerprint.sql` with `-v dump=1` | old server | dump to stdout and a fingerprint (count and checksum per table) from one snapshot; writes nothing there |
| 2 | `2-before-restore.sql`, then `pg_restore --single-transaction --exit-on-error --no-owner` | new, empty database | the roles the dump names, then the rows |
| 3 | `1-fingerprint.sql` | new database | must be the same file as in step 1 |
| 4 | the chart upgrade (bootstrap, migrate, grants) | new database | adopts the old history, runs the new migrations, `../grants/after-bootstrap.sql` |
| 5 | `3-split-core.sql`, then again with `-v execute=1` | new database, services at zero | the split: one transaction, compared, or nothing |
| 6 | content seed, then `4-check-content.sql` | new environment | the packs a learner's device downloads |

A broken step leaves nothing behind: start that step again. A finished split says `SPLIT_ALREADY_DONE` and copies nothing. The old tables stay in `public`,
unchanged, until a later release drops them.

`made-up-rows.sql` and `scripts/integration/split-core-rehearsal.mts` test all this on made-up rows in a throw-away container.

## Where every old column goes

Every moved table keeps every column under the same name and type. How it is compared, for all of them: the number of rows, and one checksum over all columns
of all rows in order of `id`, on both sides, inside the transaction of the copy; a difference rolls everything back.

| Old table | New place | Columns, all copied as they are |
| --- | --- | --- |
| `public.purchases` | `commerce.purchases` | `purchase_id`, `learner_id`, `plan`, `amount_vnd`, `currency`, `rail`, `order_code`, `provider_ref`, `status`, `created_at`, `updated_at`, `expires_at`, `confirmed_at`, `id` |
| `public.purchase_events` | `commerce.purchase_events` | `event_id`, `purchase_id`, `kind`, `rail`, `provider_ref`, `created_at`, `order_code`, `amount_vnd`, `currency`, `reason`, `id` |
| `public.entitlements` | `commerce.entitlements` | `learner_id`, `premium_until`, `updated_at`, `id` |
| `public.profile_learners` | `identity.profile_learners` | `learner_id`, `display_name`, `avatar_key`, `avatar_content_type`, `avatar_size`, `avatar_updated_at`, `updated_at`, `cv_slug`, `cv_public`, `account_name`, `id` |
| `public.identity_sessions` | `identity.identity_sessions` | `id`, `user_id`, `created_at`, `refreshed_at`, `user_agent`, `ip` |
| `public.identity_refresh_tokens` | `identity.identity_refresh_tokens` | `id`, `identity_session_id`, `user_id`, `token_hash`, `created_at`, `expires_at`, `used_at`, `raced_count` |
| `public.identity_email_tokens` | `identity.identity_email_tokens` | `id`, `user_id`, `purpose`, `token_hash`, `expires_at`, `used_at`, `created_at` |
| `public.identity_attempts` | `identity.identity_attempts` | `id`, `key`, `hits`, `reset_at` |
| `public.projects` | `career.projects` | `project_id`, `learner_id`, `name`, `kind`, `topic`, `language`, `stack`, `track`, `repo_url`, `deployed_url`, `ci_secret`, `created_at`, `updated_at`, `github_repository`, `github_repository_id`, `id` |
| `public.project_check_documents` | `career.project_check_documents` | `document_set`, `document_key`, `body`, `imported_at`, `id` |
| `public.project_ci_runs` | `career.project_ci_runs` | `project_id`, `run_id`, `commit_sha`, `passed`, `received_at`, `attestation`, `id` |
| `public.project_concepts` | `career.project_concepts` | `project_id`, `concept_id`, `location`, `endpoint`, `sample_body`, `updated_at`, `id` |
| `public.project_evidence` | `career.project_evidence` | `evidence_id`, `project_id`, `concept_id`, `slot`, `source`, `passed`, `ref`, `run_id`, `commit_sha`, `detail`, `at`, `id` |
| `public.project_probe_runs` | `career.project_probe_runs` | `run_id`, `project_id`, `url`, `passed`, `results`, `at`, `id` |
| `public.project_proofs` | `career.project_proofs` | `project_id`, `subject`, `proved_at`, `id` |
| `public.career_experience_items` | `career.career_experience_items` | `item_id`, `verification_code`, `learner_id`, `item_type`, `part`, `subject`, `project_id`, `evidence`, `evidence_revision`, `slot_values`, `grade`, `draft_line`, `line`, `state`, `assignee_id`, `teacher_only`, `submitted_at`, `due_at`, `signer_id`, `signer_role`, `signed_at`, `revoked_at`, `return_note`, `return_count`, `returned_line`, `returned_evidence_revision`, `shown_publicly`, `revision`, `created_at`, `updated_at`, `id` |
| `public.career_review_decisions` | `career.career_review_decisions` | `decision_id`, `career_experience_item_id`, `action`, `actor_id`, `actor_role`, `from_state`, `to_state`, `note`, `snapshot`, `at`, `id` |
| `public.career_reviewers` | `career.career_reviewers` | `appointment_id`, `reviewer_id`, `parts`, `capacity`, `conflicts`, `appointed_by`, `appointed_at`, `ended_at`, `id` |
| `public.relay_devices` | `career.relay_devices` | `device_id`, `learner_id`, `name`, `platform`, `device_code_digest`, `user_code`, `status`, `token_digest`, `created_at`, `expires_at`, `confirmed_at`, `last_seen_at`, `revoked_at`, `online_since`, `id`, `public_key` |
| `public.relay_events` | `career.relay_events` | `device_id`, `event_id`, `learner_id`, `kind`, `task_id`, `run_id`, `check_id`, `concept_id`, `slot`, `ref`, `passed`, `exit_code`, `duration_ms`, `commit_sha`, `body`, `created_at`, `detail`, `id` |
| `public.relay_lab_states` | `career.relay_lab_states` | `id`, `learner_id`, `course_id`, `lesson_id`, `device_id`, `boot`, `tests`, `files`, `chaos_on`, `last_synced_at`, `updated_at` |
| `public.relay_lab_submissions` | `career.relay_lab_submissions` | `id`, `learner_id`, `course_id`, `lesson_id`, `nonce`, `seed_order`, `commit_sha`, `status`, `tests`, `passed`, `reject_reason`, `hints_opened`, `time_spent_ms`, `design_doc`, `device_id`, `created_at`, `graded_at` |
| `public.relay_pair_codes` | `career.relay_pair_codes` | `id`, `code_digest`, `learner_id`, `created_at`, `expires_at`, `used_at` |
| `public.relay_lab_events` | `career.relay_lab_events` | `id`, `device_id`, `event_id`, `created_at` |
| `public.inbox_claims` | `commerce.inbox_claims` | `source`, `event_id`, `claimed_at`, `request_fingerprint`, `outcome`, `id` |
| `public.inbox_claims` | `career.inbox_claims` | `source`, `event_id`, `claimed_at`, `request_fingerprint`, `outcome`, `id` |
| `public.purchase_order_codes` (sequence) | `commerce.purchase_order_codes` | position and `is_called` |

`inbox_claims` goes to commerce and to career, and stays in core: whatever was already processed stays processed for whichever service now receives it.

## Rows made from old rows

The services no longer read each other's tables; they keep copies that events fill. No event exists for what happened before, so the copies are made here.

| New table | Made from | How it is compared |
| --- | --- | --- |
| `public.learner_entitlement_projections` | `entitlements`: `learner_id`, `premium_until`, `updated_at` | the same people with the same end date, both ways |
| `career.career_entitlement_projections` | the same; `source_event_id` is the id of the entitlement row | the same people with the same end date, both ways |
| `career.lesson_catalog_projections` | the published rows of `lesson_versions` | number of rows |
| `career.practice_summary_projections` | `practice_submissions`, `practice_solution_reveals`, `practice_problem_versions`, by the rules of `PracticeSubmissionService` | one row per learner with a graded submit; the values by the rehearsal |
| `career.career_harness_packs`, `career.career_lesson_runnables` | not from rows: their files must first stand in the object storage | step 6 |

Practice differs from the live service in one point: the service announces the one pattern just solved, this writes every pattern of the learner.

## What is not copied

| Old table | Why |
| --- | --- |
| `public.course_case_marks` | core owns it and reads it where it is |
| `public.course_case_runs` | core owns it and reads it where it is |
| `public.course_case_traces` | core owns it and reads it where it is |
| `public.course_concept_graphs` | core owns it and reads it where it is |
| `public.course_courses` | core owns it and reads it where it is |
| `public.course_lab_files` | core owns it and reads it where it is |
| `public.course_labs` | core owns it and reads it where it is |
| `public.harness_build_bindings` | core owns it and reads it where it is |
| `public.harness_contents` | core owns it and reads it where it is |
| `public.harness_stage_proofs` | core owns it and reads it where it is |
| `public.http_security_rate_windows` | left behind: request counters that expire within minutes; each service starts its own |
| `public.lesson_attempts` | core owns it and reads it where it is |
| `public.lesson_completions` | core owns it and reads it where it is |
| `public.lesson_hint_uses` | core owns it and reads it where it is |
| `public.lesson_incident_scores` | core owns it and reads it where it is |
| `public.lesson_outcome_levels` | core owns it and reads it where it is |
| `public.lesson_section_reads` | core owns it and reads it where it is |
| `public.lesson_simulation_progress` | core owns it and reads it where it is |
| `public.lesson_topics` | core owns it and reads it where it is |
| `public.lesson_versions` | core owns it and reads it where it is |
| `public.mcp_access_tokens` | core owns it and reads it where it is |
| `public.mcp_vector_points` | core owns it and reads it where it is |
| `public.notes` | core owns it and reads it where it is |
| `public.notifications` | core owns it and reads it where it is |
| `public.path_choices` | core owns it and reads it where it is |
| `public.practice_hint_reveals` | core owns it and reads it where it is |
| `public.practice_pattern_intros` | core owns it and reads it where it is |
| `public.practice_problem_versions` | core owns it and reads it where it is |
| `public.practice_solution_reveals` | core owns it and reads it where it is |
| `public.practice_submissions` | core owns it and reads it where it is |
| `public.review_answers` | core owns it and reads it where it is |
| `public.review_cards` | core owns it and reads it where it is |
| `public.review_decks` | core owns it and reads it where it is |
| `public.review_deck_versions` | core owns it and reads it where it is |
| `public.review_learner_decks` | core owns it and reads it where it is |
| `public.review_reviews` | core owns it and reads it where it is |
| `public.review_settings` | core owns it and reads it where it is |
| `public.review_states` | core owns it and reads it where it is |
| `public.starci_seed_receipts` | the record of applied content seeds, read by the deploy where it is |
| `public.streak_actions` | core owns it and reads it where it is |
| `public.streak_states` | core owns it and reads it where it is |

`auth.users`, `auth.identities` and `auth.sessions` stay in schema `auth` of the same database; passwords and ids are what they were.
