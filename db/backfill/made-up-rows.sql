-- Made-up rows in the shape of the single v0.0.13 database, for the rehearsal of 3-split-core.sql alone; no real person, purchase or secret.
-- Every table that moves gets rows and every one of its columns is filled at least once, so a lost column cannot pass unseen.
-- Refuses a database that already has accounts.
\set ON_ERROR_STOP on
begin;
do $$ begin if exists (select from auth.users) then raise exception 'MADE_UP_ROWS_REFUSED: this database has accounts'; end if; end $$;
create function pg_temp.uid(kind text, n integer) returns uuid language sql immutable as $$ select md5(kind || ':' || n)::uuid $$;
create function pg_temp.hex(kind text, n integer) returns text language sql immutable as $$ select md5(kind || n) || md5(n || kind) $$;

insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at, is_anonymous)
select pg_temp.uid('learner', n), 'learner' || n || '@example.test', 'made-up', now(), now(), now(), false from generate_series(1, 200) n;

-- Learners 1-80 bought: 1-50 still have Premium, 51-80 had it. 81-120 only tried. The rest never opened the checkout.
insert into public.purchases (purchase_id, learner_id, plan, amount_vnd, currency, rail, order_code, provider_ref, status, created_at, updated_at, expires_at, confirmed_at)
select pg_temp.uid('purchase', n), pg_temp.uid('learner', n), 'made-up-plan', 100000 + n, 'VND', case when n % 2 = 0 then 'payos' else 'sepay' end,
       case when n % 2 = 0 then n::text else 'SE-' || n end, case when n <= 80 then 'ref-' || n end,
       case when n <= 78 then 'paid' when n <= 80 then 'voided' else (array['pending', 'failed', 'canceled', 'expired'])[1 + n % 4] end,
       now() - interval '40 days', now() - interval '39 days', now() - interval '39 days', case when n <= 80 then now() - interval '39.5 days' end
  from generate_series(1, 120) n;
select setval('public.purchase_order_codes', 120) \g /dev/null
insert into public.purchase_events (event_id, purchase_id, kind, rail, provider_ref, created_at, order_code, amount_vnd, currency, reason)
select pg_temp.uid('purchase-event', n), pg_temp.uid('purchase', n), 'paid', 'sepay', 'ref-' || n, now(), 'SE-' || n, 100000 + n, 'VND', null from generate_series(1, 78) n
union all select pg_temp.uid('purchase-event', n), pg_temp.uid('purchase', n), 'payment-voided', 'sepay', 'ref-' || n, now(), 'SE-' || n, 1, 'VND', 'made up' from generate_series(79, 80) n
union all select pg_temp.uid('purchase-event', 81), null, 'confirmation-refused', 'sepay', 'ref-x', now(), 'SE-x', 1, 'VND', 'unknown order';
insert into public.entitlements (learner_id, premium_until, updated_at)
select pg_temp.uid('learner', n), case when n = 1 then 'infinity' when n <= 50 then now() + n * interval '1 day' else now() - n * interval '1 hour' end, now() - interval '39 days'
  from generate_series(1, 80) n;
insert into public.inbox_claims (source, event_id, claimed_at, request_fingerprint, outcome)
select case n % 3 when 0 then 'sepay' when 1 then 'project-ci' else 'harness-ci' end, 'event-' || n, now(), pg_temp.hex('claim', n), '{"b": 1, "a": [null, "é"]}' from generate_series(1, 60) n;

insert into public.profile_learners (learner_id, display_name, avatar_key, avatar_content_type, avatar_size, avatar_updated_at, updated_at, cv_slug, cv_public, account_name)
select pg_temp.uid('learner', n), E'Người học "' || n || E'"\t😀', case when n % 2 = 0 then 'avatars/' || n end, case when n % 2 = 0 then 'image/png' end,
       case when n % 2 = 0 then n end, case when n % 2 = 0 then now() end, now(), case when n % 5 = 0 then 'cv-' || n end, n % 5 = 0, 'account-' || n
  from generate_series(1, 200) n;
insert into public.identity_sessions (id, user_id, user_agent, ip)
select pg_temp.uid('session', n), pg_temp.uid('learner', n), 'made-up agent', '192.0.2.1' from generate_series(1, 150) n;
insert into public.identity_refresh_tokens (identity_session_id, user_id, token_hash, expires_at, used_at, raced_count)
select pg_temp.uid('session', n), pg_temp.uid('learner', n), pg_temp.hex('refresh', n), now() + interval '9 days', case when n % 2 = 0 then now() end, n % 3 from generate_series(1, 150) n;
insert into public.identity_email_tokens (id, user_id, purpose, token_hash, expires_at, used_at, created_at)
select pg_temp.uid('mail', n), pg_temp.uid('learner', n), case when n % 2 = 0 then 'confirm' else 'reset' end, pg_temp.hex('mail', n), now(), case when n % 2 = 0 then now() end, now() from generate_series(1, 20) n;
insert into public.identity_attempts (key, hits, reset_at) select 'attempt-' || n, n, now() from generate_series(1, 10) n;

insert into public.projects (project_id, learner_id, name, kind, topic, language, stack, track, repo_url, deployed_url, ci_secret, created_at, updated_at, github_repository, github_repository_id)
select pg_temp.uid('project', n), pg_temp.uid('learner', n), 'Project ' || n, case when n % 2 = 0 then 'agent' else 'app' end, 'topic', 'vi', 'node', case when n % 2 = 0 then 'claude' end,
       'https://example.test/r' || n, 'https://example.test/d' || n, 'made-up-' || n, now(), now(), 'example/r' || n, n::text from generate_series(1, 40) n;
insert into public.project_check_documents (document_set, document_key, body, imported_at) select 'catalog', 'doc-' || n, '{"z": 1.50, "a": {}}', now() from generate_series(1, 5) n;
insert into public.project_ci_runs (project_id, run_id, commit_sha, passed, received_at, attestation)
select pg_temp.uid('project', n), 'run-' || n, repeat('a', 40), n % 2 = 0, now(), case when n % 2 = 0 then 'attested' else 'signed-only' end from generate_series(1, 40) n;
insert into public.project_concepts (project_id, concept_id, location, endpoint, sample_body, updated_at) select pg_temp.uid('project', n), 'concept', 'src/a.ts', '/a', '{}', now() from generate_series(1, 40) n;
insert into public.project_evidence (project_id, concept_id, slot, source, passed, ref, run_id, commit_sha, detail, at)
select pg_temp.uid('project', n), 'concept', 'test', 'relay', true, 'ref', 'run-' || n, repeat('b', 40), '{"n": 1}', now() from generate_series(1, 40) n;
insert into public.project_probe_runs (project_id, url, passed, results, at) select pg_temp.uid('project', n), 'https://example.test', true, '[]', now() from generate_series(1, 10) n;
insert into public.project_proofs (project_id, subject, proved_at) select pg_temp.uid('project', n), 'proof', now() from generate_series(1, 10) n;

insert into public.career_experience_items (item_id, verification_code, learner_id, item_type, part, subject, project_id, evidence, slot_values, grade, draft_line, line, state, assignee_id, teacher_only,
       submitted_at, due_at, signer_id, signer_role, signed_at, revoked_at, return_note, return_count, returned_line, returned_evidence_revision, shown_publicly, created_at, updated_at)
select pg_temp.uid('item', n), 'code-' || n, pg_temp.uid('learner', n), 'type', 'projects', 'Subject', pg_temp.uid('project', n)::text, '[{"a": 1}]', '{"a": 1}', '{"score": 9}', '{"vi": "x"}', '{"vi": "y"}', 'verified',
       pg_temp.uid('learner', 199), true, now(), now(), pg_temp.uid('learner', 199), 'TEACHER', now(), now(), 'note', 1, '{"vi": "z"}', 1, true, now(), now() from generate_series(1, 30) n;
insert into public.career_review_decisions (career_experience_item_id, action, actor_id, actor_role, from_state, to_state, note, snapshot, at)
select item_id, 'approve', signer_id, 'TEACHER', 'pending-review', 'verified', 'note', '{"a": 1}', now() from public.career_experience_items;
insert into public.career_reviewers (reviewer_id, parts, capacity, conflicts, appointed_by, appointed_at, ended_at) values (pg_temp.uid('learner', 199), '["projects"]', 3, '[]', pg_temp.uid('learner', 200), now(), now());

insert into public.relay_devices (device_id, learner_id, name, platform, device_code_digest, user_code, status, token_digest, created_at, expires_at, confirmed_at, last_seen_at, revoked_at, online_since, public_key)
select pg_temp.uid('device', n), pg_temp.uid('learner', n), 'pc', 'linux', pg_temp.hex('device', n), 'C' || n, 'active', pg_temp.hex('token', n), now(), now(), now(), now(), now(), now(), 'made-up' from generate_series(1, 30) n;
insert into public.relay_events (device_id, event_id, learner_id, kind, task_id, run_id, check_id, concept_id, slot, ref, passed, exit_code, duration_ms, commit_sha, body, created_at, detail)
select pg_temp.uid('device', n), pg_temp.uid('relay-event', n), pg_temp.uid('learner', n), 'check.result', 't', 'r', 'c', 'k', 'test', 'ref', true, 0, 10, repeat('c', 40), 'log', now(), '{"a": 1}' from generate_series(1, 30) n;
insert into public.relay_lab_events (device_id, event_id, created_at) select pg_temp.uid('device', n), pg_temp.uid('lab-event', n), now() from generate_series(1, 30) n;
insert into public.relay_lab_states (learner_id, course_id, lesson_id, device_id, tests, files, last_synced_at, updated_at)
select pg_temp.uid('learner', n), 'course', 'lesson', pg_temp.uid('device', n), '[]', '{}', now(), now() from generate_series(1, 30) n;
insert into public.relay_lab_submissions (learner_id, course_id, lesson_id, nonce, seed_order, commit_sha, status, tests, passed, reject_reason, device_id, created_at, graded_at)
select pg_temp.uid('learner', n), 'course', 'lesson', pg_temp.hex('nonce', n), '[1]', repeat('d', 40), 'graded', '[]', true, 'none', pg_temp.uid('device', n), now(), now() from generate_series(1, 30) n;
insert into public.relay_pair_codes (code_digest, learner_id, created_at, expires_at, used_at) select pg_temp.hex('pair', n), pg_temp.uid('learner', n), now(), now(), now() from generate_series(1, 5) n;

-- Practice: two published problems in arrays, one in graph, and one that is no longer published.
insert into public.practice_problem_versions (problem_id, version, content_hash, status, pattern_id, order_index, difficulty, tags, time_limit_ms, memory_limit_kb, titles, content, starter_codes, examples, tests, solutions, source_hashes, imported_at)
select p, 'v1', 'h', s, k, 1, 'easy', '[]', 1000, 1000, '{}', '{}', '{}', '[]', '[]', '{}', '{}', now()
  from (values ('one', 'published', 'arrays'), ('two', 'published', 'arrays'), ('three', 'published', 'graph'), ('old', 'superseded', 'arrays')) v (p, s, k);
-- Learner 1: solves one in Python twice and two in C++ and Python, fails three; looked at one after solving it and at two before. Learner 2: a run and an
-- internal error only. Learner 3: a wrong answer only.
insert into public.practice_submissions (learner_id, problem_id, problem_version, language, kind, source, verdict, tests, passed_count, total_count, created_at, updated_at, finished_at)
select pg_temp.uid('learner', l), p, 'v1', g, k, 'x', v, '[]', 0, 1, t::timestamptz, t::timestamptz, t::timestamptz
  from (values (1, 'one', 'python', 'submit', 'accepted', '2026-12-01'), (1, 'one', 'python', 'submit', 'accepted', '2026-12-02'), (1, 'two', 'cpp', 'submit', 'accepted', '2026-12-03'),
               (1, 'two', 'python', 'submit', 'accepted', '2026-12-04'), (1, 'three', 'java', 'submit', 'wrong-answer', '2026-12-05'), (1, 'old', 'java', 'submit', 'accepted', '2026-12-06'),
               (2, 'one', 'java', 'run', 'accepted', '2026-12-01'), (2, 'one', 'java', 'submit', 'internal-error', '2026-12-01'), (3, 'one', 'java', 'submit', 'wrong-answer', '2026-12-01')) v (l, p, g, k, v, t);
insert into public.practice_solution_reveals (learner_id, problem_id, revealed_at) values (pg_temp.uid('learner', 1), 'one', '2026-12-10'), (pg_temp.uid('learner', 1), 'two', '2026-12-01');
insert into public.lesson_versions (lesson_id, version, content_hash, status, category, difficulty, minutes_read, implementation, sort_index, titles, descriptions, source_hashes, content, imported_at, lesson_group, topic)
select 'lesson-' || n, v, 'h', case v when 'v2' then 'published' else 'superseded' end, 'c', 'foundation', 5, 'i', n, '{"vi": "Bài", "en": "Lesson"}', '{}', '{}', '{}', now(), 'g', 't' from generate_series(1, 12) n, unnest(array['v1', 'v2']) v;
-- The edge cases. Learner 201 deleted the account but bought before (the purchase stays, the account row is gone); learner 200 is marked deleted and banned.
-- Learner 79's payment was refunded and the right taken back. Times written in another zone and to the microsecond; a profile of NULLs; an old sequence far
-- beyond the highest code.
insert into public.purchases (purchase_id, learner_id, plan, amount_vnd, currency, rail, order_code, provider_ref, status, created_at, updated_at, expires_at, confirmed_at)
values (pg_temp.uid('purchase', 201), pg_temp.uid('learner', 201), 'gói Trọn đời – ưu đãi "Tết"', 2147483647, 'VND', 'sepay', 'SE-201', 'ref-201', 'paid',
        '2026-10-01 00:00:00.123456+07', '2026-10-01 01:00:00.000001+07', '2026-10-02 00:00:00+07', '2026-09-30 23:59:59.999999-05');
insert into public.entitlements (learner_id, premium_until, updated_at) values (pg_temp.uid('learner', 201), '2036-10-01 00:00:00.123456+07', now());
insert into public.purchase_events (event_id, purchase_id, kind, rail, provider_ref, created_at, order_code, amount_vnd, currency, reason)
values (pg_temp.uid('purchase-event', 200), pg_temp.uid('purchase', 79), 'premium-revoked', 'sepay', null, now(), null, null, null, null);
update auth.users set deleted_at = now(), banned_until = 'infinity' where id = pg_temp.uid('learner', 200);
update public.profile_learners set display_name = null, avatar_key = null, avatar_content_type = null, avatar_size = null, avatar_updated_at = null, cv_slug = null, account_name = null
 where learner_id = pg_temp.uid('learner', 200);
select setval('public.purchase_order_codes', 5000) \g /dev/null
insert into public.notes (id, body, created_at) select gen_random_uuid(), 'ghi chú số ' || n || ' – Đặng Thị Ái', now() from generate_series(1, 5) n;
commit;
