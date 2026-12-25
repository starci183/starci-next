# content

The teacher's content lives in git outside the app and reaches it without a release, as a pinned seed standard the harness loads
at bring-up. The app renders and grades that content; it never owns or rewrites it.

## Terms
- **Seed standard**: the private `starci183/starci-next-seed-standard`. People author under `raw/` (the Essentials courses, labs and
  concept graph, the Projects check set, the harness); its `adapter/` converts them into `manifest.json`, `data/`, `blobs/` and `index/` (`contexts/project/data/adapter-files.yaml`).
- **Pin**: the commit `data.sets` of `.starcistacks/application-stacks.yaml` names (set `content`). The loader reads the standard at
  that commit only; a moved pin is reported `DATA_STANDARD_CHANGED` until the set declares `force: true`.
- **Seed door**: `cli data database <verb>`, the `adapter.command` of the `database` store. It serves the store over
  `starci/data-entries`; each set of the standard is written by the capability that owns its tables (the `essentials-*`
  sets by `course`, the `project-*` sets by `project`, the `harness-*` sets by `harness`).
- **Placeholder**: content we wrote while the teacher has not, marked status `draft` and author `ai-placeholder`.

## Rules
1. The build never waits for the teacher, and nobody asks the teacher to write before shipping: we write placeholders, push them to the
   standard, and the teacher replaces them later (owner).
2. Every placeholder is marked `draft` / `ai-placeholder` so the teacher can find it; an unmarked placeholder is a defect.
3. Content text never has its source of truth in the app repo. The dev stack keeps its demo copies as typed JSON under
   `.starcistacks/dev/app/seeds/data/`. Its seed step runs `scripts/integration/dev-seed.mts` with the app login and row
   security active. The review integration fixture reads the same deck and card data on its test connection.
4. A lesson version is immutable: its label is the head of the content hash, and the same label with other bytes is refused. A changed
   lesson is a new version that supersedes the live one.
5. The app shows the teacher's text and rubrics as written. A missing piece shows as missing ("đang soạn", "Sắp có"), never invented.
6. Lessons are written by topic, and a lesson's source code is TypeScript only (owner 2026-11-17).
7. There is one way in: the bring-up's seed step. No command, variable or clone of the standard's repository exists in the app (R435).
8. A set the standard carries and no capability holds is refused (`SEED_SET_NOT_HELD`) and the pin is not applied, so a new kind of
   content never arrives unread; the sets of the retired mock interview are acknowledged and written nowhere.

## Harness content release

The copy manifest uses `starci/data-manifest` with format `starci-next-seed-standard`. Each record set uses
`starci-next-seed-standard/<set>` in both the manifest and the database store description. The lesson record
inside an entry keeps its own content schema. Regenerate the external manifest with the matching seed library
and verify the record sets against the store description before promoting the pinned content commit.

The harness importer and the learner relay require the same exact YAML identifiers under `raw/harness/`.
Build `stages.yaml` uses `starci/harness-build`, doctor probes use `starci/harness-probe` and trial `trap.yaml` uses
`starci/harness-trap`. Missing identifiers and version suffixes are rejected.
An item of a stage's `e2e` list is an id, or `{ id, title: { vi, en } }`: `/harness` shows the title instead of the id. A title says
what the case asks for in the learner's words; a test kept under `hidden/` has none, and the importer refuses one that does.

Before rolling out these readers, update the three schemas and their source documents in the external content repository.
Regenerate the seed standard and its doctor and trial packs from those sources, so the content hashes match the new bytes.
Verify the regenerated files with the new importer and relay, review the seed commit pin and coordinate the relay release
with the switch to the new content. A client expecting a version suffix cannot consume the new probes.

## Example
The first bring-up at the pin applies it: `essentials-courses`, `essentials-labs`, `essentials-lab-files` and `essentials-concept-graph` upsert as versions into the `course_*` tables, `project-catalog`,
`project-probes` and `project-kit` upsert into `project_check_documents`, the `harness-*` sets are written by `harness`, and a receipt `content@<commit>` is written. The second
bring-up at the same pin skips it. To publish new content: commit `raw/`, run the adapter, merge to the standard's main, then move
`commit` in `application-stacks.yaml` (with `force: true` for that commit).

## Don't / Instead
- Don't edit a V1 lesson in place; a V2 lesson corrects it in its "Điều chỉnh nhận thức" section.
- Don't build or seed a sample project or invented text; ship the empty state ([projects](projects.md)).
- Don't add a command that pulls the standard's repository; declare it in `data.sets` and add the set to the door.

## Where
`be/src/modules/integrations/seed/` (the store and the door), `be/src/features/cli/data/` (`cli data database`),
the sets, registered in `be/apps/cli/src/compose/domain.ts`: `be/src/modules/domain/course/course-*-seed.service.ts`,
`be/src/modules/domain/project/project-check-document.service.ts`, `be/src/modules/domain/harness/harness-seed.service.ts`

Related: [essentials](essentials.md), [learning-program](learning-program.md)
