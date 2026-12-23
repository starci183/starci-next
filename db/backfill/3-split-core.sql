-- Split of the single v0.0.13 database, step 3 of 3: copies the rows whose tables moved from `public` into the schemas identity, commerce and
-- career, and fills the projections the services read instead of each other's tables. Run once, by the superuser, after all four migration chains
-- are applied and while every service is stopped. It is a data move, not a migration: a migration may not cross schemas (R459).
--
--   psql ... -f 3-split-core.sql                 dry run: does all the work, prints the comparison, rolls back
--   psql ... -v execute=1 -f 3-split-core.sql    the same, and commits
--
-- What it promises
--   * One transaction: everything arrives or nothing does. The old rows in `public` are read and never changed.
--   * Ids and every other column are copied as they are.
--   * Per table, the row count and a checksum over every column must be equal on both sides, or it stops and rolls back.
--   * Every table of `public` is named below as moved, staying or left behind, and a moved table has the same columns and types on both sides;
--     an unknown table or a column without a counterpart stops it (SPLIT_TABLE_UNKNOWN, SPLIT_COLUMNS_DIFFER).
--   * Repeatable: the receipt table starci_backfill.split_core records a finished run. A later run copies nothing, so it cannot bring back a row a
--     person deleted since, and says so. To redo a rehearsal, restore the backup again.
-- It prints table names, counts and checksums, never a row.
\set ON_ERROR_STOP on
\set QUIET on
\pset pager off
begin;
set local client_min_messages = notice;
set local timezone = 'UTC';
select pg_advisory_xact_lock(hashtextextended('starci-next/split-core', 0)) \g /dev/null

create schema if not exists starci_backfill;
revoke all on schema starci_backfill from public;
create table if not exists starci_backfill.split_core (
    source text not null,
    target text not null,
    source_rows bigint not null,
    target_rows bigint not null,
    checksum text not null,
    finished_at timestamptz not null default now(),
    primary key (source, target)
);

-- Purchases and access rights first, then people, then their work. A parent stands before its children.
create temporary table moved (ord integer generated always as identity, source text not null, target text not null) on commit drop;
insert into moved (source, target) values
    ('purchases', 'commerce.purchases'),
    ('purchase_events', 'commerce.purchase_events'),
    ('entitlements', 'commerce.entitlements'),
    ('profile_learners', 'identity.profile_learners'),
    ('identity_sessions', 'identity.identity_sessions'),
    ('identity_refresh_tokens', 'identity.identity_refresh_tokens'),
    ('identity_email_tokens', 'identity.identity_email_tokens'),
    ('identity_attempts', 'identity.identity_attempts'),
    ('projects', 'career.projects'),
    ('project_check_documents', 'career.project_check_documents'),
    ('project_ci_runs', 'career.project_ci_runs'),
    ('project_concepts', 'career.project_concepts'),
    ('project_evidence', 'career.project_evidence'),
    ('project_probe_runs', 'career.project_probe_runs'),
    ('project_proofs', 'career.project_proofs'),
    ('career_experience_items', 'career.career_experience_items'),
    ('career_review_decisions', 'career.career_review_decisions'),
    ('career_reviewers', 'career.career_reviewers'),
    ('relay_devices', 'career.relay_devices'),
    ('relay_events', 'career.relay_events'),
    ('relay_lab_states', 'career.relay_lab_states'),
    ('relay_lab_submissions', 'career.relay_lab_submissions'),
    ('relay_pair_codes', 'career.relay_pair_codes'),
    ('relay_lab_events', 'career.relay_lab_events'),
    -- What was already processed stays processed for whichever service now receives it: the claims go to both, and stay in core.
    ('inbox_claims', 'commerce.inbox_claims'),
    ('inbox_claims', 'career.inbox_claims');

create temporary table kept (source text primary key, reason text not null) on commit drop;
insert into kept (source, reason)
select name, 'core owns it and reads it where it is'
  from unnest(array[
    'course_case_marks', 'course_case_runs', 'course_case_traces', 'course_concept_graphs', 'course_courses', 'course_lab_files', 'course_labs',
    'harness_build_bindings', 'harness_contents', 'harness_stage_proofs', 'lesson_attempts', 'lesson_completions', 'lesson_hint_uses',
    'lesson_incident_scores', 'lesson_outcome_levels', 'lesson_section_reads', 'lesson_simulation_progress', 'lesson_topics', 'lesson_versions',
    'mcp_access_tokens', 'mcp_vector_points', 'notes', 'notifications', 'path_choices', 'practice_hint_reveals', 'practice_pattern_intros',
    'practice_problem_versions', 'practice_solution_reveals', 'practice_submissions', 'review_answers', 'review_cards', 'review_deck_versions',
    'review_decks', 'review_learner_decks', 'review_reviews', 'review_settings', 'review_states', 'streak_actions', 'streak_states']) as name;
insert into kept (source, reason) values
    ('starci_seed_receipts', 'the record of applied content seeds, read by the deploy where it is'),
    ('queue', 'made empty by the new core migration'),
    ('jobs', 'made empty by the new core migration'),
    ('job_effects', 'made empty by the new core migration'),
    ('message_outbox', 'made empty by the new core migration'),
    ('message_inbox', 'made empty by the new core migration'),
    ('learner_entitlement_projections', 'filled below from entitlements'),
    ('http_security_rate_windows', 'left behind: request counters that expire within minutes; each service starts its own');

do $$
declare
    item record;
    found_name text;
    busy integer;
    old_rows bigint;
    new_rows bigint;
    old_sum text;
    new_sum text;
begin
    -- Nothing may write while rows are compared and copied.
    select count(*) into busy from pg_stat_activity
     where datname = current_database() and usename in ('identity_app', 'commerce_app', 'app_be', 'career_app');
    if busy > 0 then
        raise exception 'SPLIT_SERVICES_RUNNING: % connection(s) of the services are open; scale them to zero first', busy;
    end if;

    if exists (select from starci_backfill.split_core) then
        raise notice 'SPLIT_ALREADY_DONE: this database was split at %; nothing is copied again',
            (select max(finished_at) from starci_backfill.split_core);
        return;
    end if;

    -- Nothing is dropped silently: every table and every column has a place.
    select string_agg(c.relname, ', ' order by c.relname) into found_name
      from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
       and c.relname not in (select source from moved union all select source from kept);
    if found_name is not null then
        raise exception 'SPLIT_TABLE_UNKNOWN: public holds tables this file does not name: %', found_name;
    end if;
    for item in select * from moved order by ord loop
        select string_agg(coalesce(o.attname, n.attname)::text, ', ') into found_name
          from (select attname, format_type(atttypid, atttypmod) as kind from pg_attribute
                 where attrelid = format('public.%I', item.source)::regclass and attnum > 0 and not attisdropped) o
          full join (select attname, format_type(atttypid, atttypmod) as kind from pg_attribute
                      where attrelid = item.target::regclass and attnum > 0 and not attisdropped) n
            on n.attname = o.attname and n.kind = o.kind
         where o.attname is null or n.attname is null;
        if found_name is not null then
            raise exception 'SPLIT_COLUMNS_DIFFER: public.% and % differ in: %', item.source, item.target, found_name;
        end if;
    end loop;

    for item in select * from moved order by ord loop
        execute format('lock table public.%I in share mode', item.source);
        execute format('lock table %s in exclusive mode', item.target);
        execute format('select count(*) from %s', item.target) into new_rows;
        if new_rows > 0 then
            raise exception 'SPLIT_TARGET_NOT_EMPTY: % already holds % row(s) and no finished run is recorded', item.target, new_rows;
        end if;
        select string_agg(format('%I', attname), ', ' order by attnum) into found_name
          from pg_attribute where attrelid = item.target::regclass and attnum > 0 and not attisdropped;
        execute format('insert into %s (%s) select %s from public.%I', item.target, found_name, found_name, item.source);
        -- jsonb orders its keys, so the text of a row does not depend on the order of the columns.
        execute format('select count(*), md5(coalesce(string_agg(md5(to_jsonb(t)::text), '''' order by t.id), '''')) from public.%I t', item.source)
           into old_rows, old_sum;
        execute format('select count(*), md5(coalesce(string_agg(md5(to_jsonb(t)::text), '''' order by t.id), '''')) from %s t', item.target)
           into new_rows, new_sum;
        if old_rows <> new_rows or old_sum <> new_sum then
            raise exception 'SPLIT_MISMATCH: public.% has % row(s), % has %, checksums equal: %',
                item.source, old_rows, item.target, new_rows, old_sum = new_sum;
        end if;
        insert into starci_backfill.split_core (source, target, source_rows, target_rows, checksum)
        values ('public.' || item.source, item.target, old_rows, new_rows, new_sum);
    end loop;

    -- The order codes: the new code no longer draws from the sequence, but its position is carried so that it can never hand out an old code.
    perform setval('commerce.purchase_order_codes', s.last_value, s.is_called) from public.purchase_order_codes s;

    -- Access rights as learning and career read them. Without these rows a paying learner loses Premium in both until the next purchase.
    insert into public.learner_entitlement_projections (learner_id, premium_until, source_event_id, updated_at)
    select learner_id, premium_until, null, updated_at from public.entitlements;
    -- career demands an event id; no event exists for an old grant, so the id of the entitlement row stands in for it.
    insert into career.career_entitlement_projections (learner_id, premium_until, source_event_id, updated_at)
    select learner_id, premium_until, id, updated_at from public.entitlements;

    -- The lesson names career shows, as LessonImportService announces them.
    insert into career.lesson_catalog_projections (lesson_id, version, topic, category, difficulty, titles, status, source_event_id, updated_at)
    select lesson_id, version, topic, category, difficulty, titles, 'published', null, imported_at
      from public.lesson_versions where status = 'published';

    -- The practice evidence career reads, by the rules of PracticeSubmissionService.loadPatternSnapshot, for every pattern at once.
    insert into career.practice_summary_projections
        (learner_id, solved_count, accepted_submissions, patterns, last_submission_at, source_event_id, updated_at)
    with title (pattern_id, vi, en) as (values
        ('arrays', 'Mảng', 'Arrays'), ('strings', 'Chuỗi', 'Strings'), ('hashing', 'Băm (hash map)', 'Hashing'),
        ('twoPointers', 'Hai con trỏ', 'Two pointers'), ('slidingWindow', 'Cửa sổ trượt', 'Sliding window'), ('sorting', 'Sắp xếp', 'Sorting'),
        ('binarySearch', 'Tìm kiếm nhị phân', 'Binary search'), ('stack', 'Ngăn xếp', 'Stack'), ('queue', 'Hàng đợi', 'Queue'),
        ('linkedList', 'Danh sách liên kết', 'Linked list'), ('recursion', 'Đệ quy', 'Recursion'), ('backtracking', 'Quay lui', 'Backtracking'),
        ('trees', 'Cây', 'Trees'), ('heap', 'Heap', 'Heap'), ('graph', 'Đồ thị', 'Graph'), ('greedy', 'Tham lam', 'Greedy'),
        ('dynamicProgramming', 'Quy hoạch động', 'Dynamic programming'), ('matrix', 'Ma trận', 'Matrix'), ('math', 'Toán', 'Math'),
        ('bitManipulation', 'Thao tác bit', 'Bit manipulation')
    ), language (id, name) as (values
        ('cpp', 'C++'), ('java', 'Java'), ('javascript', 'JavaScript'), ('python', 'Python'), ('typescript', 'TypeScript')
    ), problem as (
        select problem_id, pattern_id, count(*) over (partition by pattern_id) as problem_count
          from public.practice_problem_versions where status = 'published'
    ), graded as (
        select s.learner_id, p.pattern_id, s.problem_id, s.verdict, s.language, s.created_at, coalesce(s.finished_at, s.created_at) as ended_at
          from public.practice_submissions s join problem p using (problem_id)
         where s.kind = 'submit' and s.verdict not in ('queued', 'running', 'internal-error')
    ), first_accepted as (
        select learner_id, pattern_id, problem_id, min(created_at) as accepted_at
          from graded where verdict = 'accepted' group by learner_id, pattern_id, problem_id
    ), viewed as (
        select r.learner_id, p.pattern_id, count(*) as viewed_count
          from public.practice_solution_reveals r join problem p using (problem_id)
          left join first_accepted a on a.learner_id = r.learner_id and a.problem_id = r.problem_id
         where a.accepted_at is null or r.revealed_at <= a.accepted_at
         group by r.learner_id, p.pattern_id
    ), top_language as (
        select distinct on (learner_id, pattern_id) learner_id, pattern_id, language
          from (select learner_id, pattern_id, language, count(distinct problem_id) as problems
                  from graded where verdict = 'accepted' group by learner_id, pattern_id, language) counted
         order by learner_id, pattern_id, problems desc, language collate "C"
    ), per_pattern as (
        select g.learner_id, g.pattern_id, max(p.problem_count) as problem_count,
               count(distinct g.problem_id) filter (where g.verdict = 'accepted') as accepted_count,
               max(g.ended_at) as last_at
          from graded g join problem p using (problem_id) group by g.learner_id, g.pattern_id
    )
    select s.learner_id, sum(s.accepted_count)::integer, sum(s.accepted_count)::integer,
           jsonb_object_agg(s.pattern_id, jsonb_build_object(
               'titleVi', coalesce(t.vi, s.pattern_id), 'titleEn', coalesce(t.en, s.pattern_id), 'problemCount', s.problem_count,
               'acceptedCount', s.accepted_count, 'viewedCount', coalesce(v.viewed_count, 0), 'language', coalesce(l.name, x.language))),
           max(s.last_at), null, max(s.last_at)
      from per_pattern s
      left join title t using (pattern_id)
      left join viewed v on v.learner_id = s.learner_id and v.pattern_id = s.pattern_id
      left join top_language x on x.learner_id = s.learner_id and x.pattern_id = s.pattern_id
      left join language l on l.id = x.language
     group by s.learner_id;

    -- Whoever may enter today may enter after: the same people with the same end date in the ledger and in both copies.
    if exists (
        (select learner_id, premium_until from public.entitlements except select learner_id, premium_until from public.learner_entitlement_projections)
        union all
        (select learner_id, premium_until from public.entitlements except select learner_id, premium_until from career.career_entitlement_projections)
    ) or (select count(*) from public.learner_entitlement_projections) <> (select count(*) from public.entitlements)
      or (select count(*) from career.career_entitlement_projections) <> (select count(*) from public.entitlements) then
        raise exception 'SPLIT_ACCESS_DIFFERS: the access rights in learning or career are not those of the ledger';
    end if;

    insert into starci_backfill.split_core (source, target, source_rows, target_rows, checksum)
    select v.source, v.target, v.old_rows, v.new_rows, 'derived'
      from (values
        ('public.entitlements', 'public.learner_entitlement_projections',
            (select count(*) from public.entitlements), (select count(*) from public.learner_entitlement_projections)),
        ('public.entitlements', 'career.career_entitlement_projections',
            (select count(*) from public.entitlements), (select count(*) from career.career_entitlement_projections)),
        ('public.lesson_versions (published)', 'career.lesson_catalog_projections',
            (select count(*) from public.lesson_versions where status = 'published'), (select count(*) from career.lesson_catalog_projections)),
        ('public.practice_submissions (learners)', 'career.practice_summary_projections',
            (select count(distinct s.learner_id) from public.practice_submissions s
              where s.kind = 'submit' and s.verdict not in ('queued', 'running', 'internal-error')
                and exists (select from public.practice_problem_versions p where p.problem_id = s.problem_id and p.status = 'published')),
            (select count(*) from career.practice_summary_projections))
      ) as v (source, target, old_rows, new_rows);
    if exists (select from starci_backfill.split_core where source_rows <> target_rows) then
        raise exception 'SPLIT_MISMATCH: a projection does not hold one row per source row';
    end if;
end
$$;

select source, target, source_rows, target_rows, checksum from starci_backfill.split_core order by target;
select source as "not copied", reason from kept order by source;
-- Two projections cannot be made from rows alone, because their files must first stand in the object storage.
\echo 'Still empty: career.career_harness_packs, career.career_lesson_runnables. Import the pinned seed standard once to fill them.'

\if :{?execute}
commit;
\echo 'SPLIT_DONE'
\else
rollback;
\echo 'dry run: rolled back, nothing changed'
\endif
