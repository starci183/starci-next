# learner-cli-relay

Every code task (Bản chất apply, Sự cố, Dự án, the agent steps, the Essentials lab) runs on the learner's machine through the learner CLI, which streams
results to the relay inside career-api. The server never runs the learner's code first; practice and proof are told apart so a CV
line never rests on a self-reported result.

## Terms
- **relay-cli**: the learner CLI, a nest-commander app published as `@starci/next-relay` with bin `starci-relay` (installed with `npm i -g @starci/next-relay`) (owner). *Not to confuse
  with* `be/apps/cli`, the ops CLI (database, imports, dev-grant), which never ships to learners.
- **Relay**: the realtime hub, the push-only device socket (`/socket.io`) and the feed (signed manifests and uploads over `/graphql`),
  all inside career-api's process (owner). The case doors of a lab (`relayLabCaseResult|Hint|Reset|Trace`, the rung doors) belong to learning-api, which holds the
  learner's cases: it asks career-api's `relayDeviceSelf` with the device's own token on every call whose token it is, so a revoked device is refused at once, and
  answers "try again" while career-api is away.
- **Device**: a learner machine paired to the account with `starci-relay pair <code>`, the six-digit code the web issues on the devices page (one use, ten minutes). It holds a **device key**, an Ed25519 pair made at pairing: the private half stays in the settings folder (this user only, never printed or sent), the public half is registered once.
- **Lab**: the hands-on part of an Essentials lesson. Its content is cut from the seed standard: `source/` is the starting checkout the learner gets, `framework/nestjs/` the NestJS version, `hidden/` holds the grader files.
- **Đang luyện**: a relayed or merely HMAC-signed result. **Đã chấm trên máy học viên**: a lab graded on the learner's own machine and signed with the device key; still the practice level. **Đã chứng minh**: a CI run GitHub attests, or a server rerun.

## Rules
1. The learner CLI imports no database, entitlement or ops module; it holds only the clock, ids, timer, HTTP port and logger.
2. The relay signs a manifest naming the command and the concepts; the CLI verifies it, runs only that allowlisted command, reads the
   test report's `[concept]` tags and uploads one practice result per concept, queued while offline.
3. Proof needs the GitHub Actions OIDC token of the run to name the bound repository, the commit and the run id; the per-project HMAC
   secret stays only the transport check. One verifier (`integrations/github-oidc`) checks it for the project and the harness door:
   GitHub's keys are kept an hour at most, and a check that cannot be made is refused, never taken as attested.
4. Learner-written tests count as evidence; the proved level of an incident needs its mutation score ([essentials](essentials.md)).
5. A lesson scenario run is tagged task `lesson:<lesson id>` with check id = the scenario id (slot `scenario`); a hidden challenge
   scenario has slot `challenge` and ref = the challenge id. The lesson page reads the newest run per check through
   `lessonScenarioRuns` and polls it while a run is in flight. The relay lives in career: each stored result of a lesson or of /harness
   is told to learning in the same transaction (`career.lesson-run-recorded`, `career.harness-result-recorded`), whose own copy
   (`projections/relay-results`, newest result per check) feeds the /harness states and the hint a failed run opens. `cli career
   announce-relay-runs` tells the stored ones again.
6. career-api runs one replica while the hub is in memory; a device on another replica would miss frames.
7. A learner installs Relay once with `npm i -g @starci/next-relay` and then types `starci-relay` (`contexts/code/be/cli/install.yaml`). The package is one bundled file with `--version`, `status` and, because `listen` keeps a connection open, `install-service` / `uninstall-service` (Windows Startup, macOS launchd user agent, Linux systemd user unit, no admin). The app shows the same commands in the devices guide "Cài StarCi Relay" and under "Chi tiết kỹ thuật" of the no-machine notice.
8. Every call of the CLI takes one `input` and is a door of one of two schemas: `be/contracts/career-api/schema.graphql` holds `claimRelayPairCode(input: {code, deviceName, platform})`, `registerRelayDeviceKey(input: {publicKey})` and `relayLabBoot|Tests|Files|Grade(input: …)`; `be/contracts/learning-api/schema.graphql` holds the case doors `relayLabCase…` and `relayLabRung` ([essentials](essentials.md)). A spec validates the CLI's operations and uploads against those snapshots.
9. The lab actions are `boot`, `chaos`, `test` and `grade`, plus the file watcher a boot starts; each arrives as a signed manifest (task `course:<course>/<lesson>`) and the CLI runs only the commands that manifest names, in its `dir`. `boot` fetches the lesson branch with the device token from `/api/relay/courses/<course>/<lesson>/bugs.tgz`, checks its sha256 and unpacks it into `~/starci/<course>/<lesson>`, or into the folder the learner typed on the setup page, which the manifest carries as `learnerDir` (a plain path text of at most 260 characters with no control character; the relay only signs it and never opens or runs it); a folder that is already there is kept, so the learner's work is never overwritten, and only an empty or missing folder unpacks. It then runs `git init` and commits the tree as "starci: bai <lesson> @ <commit>" (the learner commits on top), composes up, seeds when the manifest names a seed and runs the tests. `watch` uploads the files that change; the relay merges them into the files it holds. `chaos` runs `off` for the switches leaving `chaosOn` and `on` for those entering it, then the tests. The solution, `/solution.tgz`, and the NestJS version, `/framework/nestjs.tgz`, are refused until a submission passed (`RELAY_LAB_SOLUTION_LOCKED`), and the manifest then carries them (`solution`, `framework: {nestjs}`); the web draws the hidden grader matrix (steps by faults) of the lab record and offers the NestJS version after a pass.
10. `grade` takes the commit from `git rev-parse HEAD` of the learner's folder and refuses while a tracked file has an uncommitted change ("commit trước"). It runs the grading command on a clean detached worktree of that commit with the hidden files written in and `STARCI_SEED_ORDER` set, reads each hidden test by its `[scenario:<id>]` tag, and always deletes the hidden files and the worktree. The result is signed with the device key over the canonical JSON of `{submissionId, nonce, commit, tests: [{id, passed, durationMs, message}]}` and the relay accepts it only for the submission's own nonce, every hidden id once and a signature that verifies. The hidden tests never stay on the machine and their text is never uploaded.
11. A lab@2 lab declares itself in `starci-lab.yaml` (schema `starci-next-labs/lab@2`: stack, learner file, happy and unhappy cases, the ladder of reference refs, the grader, the `mcp.inspect` views), parsed and cross-checked by `labManifestOf` (`lab-manifest.schema.ts`, `lab-manifest.policy.ts`); no relay code reads lab@1. A lab test names its case as `[case:<id>]` and a broken law as `[invariant:<id>]`; the cases command of the manifest gets the ids as `{ids}` and `STARCI_CASES`.
12. The case commands run in the learner's own lab checkout: `case run <id>` runs that case and every case before it; `case diff <id>` shows the reference fix of the learner file once the case is green in the last report, with both rungs fetched from StarCi (`relayLabRung`), which serves them only once it recorded the case green (the queue is flushed first); `case reset-to <id>` first keeps the learner's work (uncommitted tracked changes included) on `cua-toi-luu-<id>` (`-2`, `-3`… never overwritten), then fetches the case's rung from StarCi (`relayLabCaseResetTo`, always allowed, which records the reset) and commits it on their branch. The checkout holds no ladder tags: the source tarball is the base rung alone. Each run and hint is uploaded as a `case.result` or `case.hint` event (a run that was not green is followed by a `case.trace`: the timeline the lab wrote to `reports/case-events.json`, read only when the file is newer than the run, a malformed line dropped, never refusing the run) (a reset is recorded by its rung door) of the shared relay protocol (`be/src/modules/platform/relay-protocol`) through the offline queue. `lab start <course>/<lesson> [--dir]` records the lab's folder (default `~/starci/<course>/<lesson>`) for the boot the lesson page sends, then listens.
13. `starci-relay mcp` is the lab MCP (stdio): `lesson_context`, `case_list`, `case_run`, `case_status`, `inspect`, `hint`, `explain`. It never returns a ladder ref, `main`, the grader or the framework map; `inspect` calls only a declared loopback view with id-shaped values; hints open in order and each opening is recorded beside the relay config and reported; `explain` answers only the REF RULE set (the lesson concept, its keywords and its transitive `requires` in the concept graph, read from the lab's `.starci/concepts.yaml` or `--concepts`) and "chưa học tới" for anything else, and the server's instructions tell the assistant to name nothing outside that set.

## Example
The learner runs `starci-relay run bf-http-foundation` in a project; the checks run locally and the concepts show "Đang luyện". After
the project's GitHub Action posts a run whose OIDC token GitHub attests, the same concepts show "Đã chứng minh". In a lab the learner commits a fix and submits; the lab shows "Đã chấm trên máy học viên" and stays at "Đang luyện".

## Don't / Instead
- Don't add a learner command to the ops CLI; add it to relay-cli's feature root.
- Don't mark proved from a relayed, HMAC-only or machine-graded result; require the attestation or a server rerun.
- Don't scale career-api past one replica before a shared hub exists.
- Don't unpack a lab over an existing folder or grade uncommitted work; keep the folder and ask for a commit.

## Where
`be/apps/relay-cli/`, `be/apps/career-api/`, `be/src/features/client-cli/relay-cli/`, `be/src/features/realtime/`,
`be/src/features/api/relay-feed/`, `be/src/modules/integrations/relay-client/`, `be/src/modules/platform/relay-protocol/`, `be/src/modules/domain/relay/`,
`be/src/modules/domain/project/`, `fe/apps/app/src/components/blocks/CourseLesson/`, `fe/apps/app/src/hooks/courseLab/`,
`fe/packages/starci-next-ui/src/composites/LessonLabPanel/`

Related: [projects](projects.md), [essentials](essentials.md), [verified-experience](verified-experience.md)
