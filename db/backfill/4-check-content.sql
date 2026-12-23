-- After the content seed ran on the new environment (career-worker has written its copies from the events): are the packs and lessons a learner's device asks
-- for there, under the same keys the learner's rows name? Superuser, reads only, prints counts. A learner's row names content by its text key (build id, lesson
-- id), never by a row id, so equal keys are the same content.
\set ON_ERROR_STOP on
do $$
declare
    expected bigint;
    found bigint;
    missing bigint;
begin
    select count(*) into expected from public.harness_contents where status = 'published' and pack is not null and kind in ('build', 'doctor-pack', 'trap');
    select count(*) into found from career.career_harness_packs p
      join public.harness_contents c on c.kind = p.kind and c.content_key = p.content_key and c.status = 'published' and c.version = p.version;
    raise notice 'harness packs: % of % published', found, expected;
    if found <> expected then raise exception 'CONTENT_PACKS_MISSING'; end if;

    select count(*) into expected from public.lesson_versions where status = 'published' and jsonb_typeof(content #> '{locales,vi,essential}') = 'object';
    select count(*) into found from career.career_lesson_runnables r
      join public.lesson_versions v on v.lesson_id = r.lesson_id and v.status = 'published' and v.version = r.version;
    raise notice 'runnable lessons: % of % published', found, expected;
    if found <> expected then raise exception 'CONTENT_LESSONS_MISSING'; end if;

    select count(*) into missing from (
        select build_id from public.harness_build_bindings union select build_id from public.harness_stage_proofs) used
     where not exists (select from career.career_harness_packs p where p.kind = 'build' and p.content_key = used.build_id);
    raise notice 'builds learners work on that have no pack: %', missing;
    if missing > 0 then raise exception 'CONTENT_BUILD_UNKNOWN'; end if;
end
$$;
