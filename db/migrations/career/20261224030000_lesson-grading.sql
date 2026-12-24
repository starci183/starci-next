-- Forward migration for the `career` database (`schema: career`).
-- Adds what a grader needs of a lesson (its language, its learning outcomes and the rubric of its AI-graded activity, in both
-- locales) to the lesson catalogue projection, written by career-worker from `learning.lesson-catalog-updated`. Null means the facts
-- have not arrived, never that the lesson has none; `cli lessons announce-catalog` fills the rows written before this column.
-- `stated_at` is when learning last changed the lesson, so an event that arrives late or twice never brings an older version back.

alter table career.lesson_catalog_projections add column grading jsonb, add column stated_at timestamptz;
