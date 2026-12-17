import { join } from "node:path"
import type { CliIo, PendingUpload } from "./relay-client.contracts"
import type { GuardEnvResult, LastRun, LessonAsk, LessonRunOptions, LessonScenario, RelayLessonSection, PickedScenarios } from "./lesson.contracts"
import { fixPromptOf } from "./lesson-prompt.policy"
import { bugsFolderOf, bugsRootOf, collides, excludeFromGit, hasFolder, lessonRootOf, place, readLast, readState, readText, removeFile, wipe, writeLast, writeState } from "./lesson-files.adapter"
import { isLessonId } from "./lesson.policy"
import { manifestKeyOf } from "./manifest-key.policy"
import { unpackSource } from "./source-pull.cli"
import {
    ledgerLinesOf,
    ledgerTextOf,
    scenarioCasesOf,
    scenarioResultOf,
    type ScenarioResult,
} from "./scenario-report.policy"
import { refusalLine } from "./relay-api.client"
import { readQueue, writeQueue } from "./upload-queue.adapter"
import { LOG_TAIL_MAX, fetchManifest, flush, sessionOf, type RelaySession } from "./task-run.cli"

/** The only language of a lesson repo. */
const LANGUAGE = "typescript"
/** How long a git or docker step may take. */
const STEP_TIMEOUT_MS = 600_000

/** What fetching a lesson manifest answered: the lesson section, or the exit code after the line was printed. */
type LessonFetch =
    | {
          readonly kind: "lesson"
          readonly session: RelaySession
          readonly manifestId: string
          readonly lesson: RelayLessonSection
      }
    | { readonly kind: "failed" }

interface RunScenarioInput {
    readonly io: CliIo
    readonly root: string
    readonly lesson: RelayLessonSection
    readonly scenario: LessonScenario
    readonly env: Readonly<Record<string, string>>
    readonly names: ReadonlyArray<string>
    readonly base: Readonly<Record<string, string>>
    readonly tier: string | undefined
}

/** Fetches and verifies the manifest of a lesson ask; prints why and answers `failed` when nothing may run. */
const fetchLesson = async (io: CliIo, lessonId: string, ask: LessonAsk): Promise<LessonFetch> => {
    const read = sessionOf(io)
    if (read.kind === "unpaired") {
        io.err(read.line)
        return { kind: "failed" }
    }
    const { session } = read
    writeQueue(io.env, await flush(io, session, readQueue(io.env)))
    const fetched = await fetchManifest(
        io,
        session,
        { taskId: `lesson:${lessonId}`, ...ask },
        manifestKeyOf(io.env, session.baseUrl),
    )
    if (fetched.kind !== "verified") {
        io.err(
            fetched.kind === "refused"
                ? refusalLine(fetched)
                : "The manifest is not signed by StarCi; nothing was run.",
        )
        return { kind: "failed" }
    }
    const { lesson } = fetched.manifest
    if (lesson?.lessonId !== lessonId) {
        io.err("StarCi sent no lesson for this ask; nothing was run.")
        return { kind: "failed" }
    }
    return { kind: "lesson", session, manifestId: fetched.manifest.manifestId, lesson }
}

/** `starci-relay pull <lesson> [--lang typescript]`: downloads the tarball of the lesson's `source/` that StarCi signed, checks its sha256 and its listing (no link, no path above the folder, nothing from `hidden/`), unpacks it into `./<lesson>` and makes it a git repository with one initial commit, so the learner can push it to their own GitHub for CI proof. */
export const pullLesson = async (
    io: CliIo,
    lessonId: string,
    lang: string | undefined,
    cwd: string,
    bugs = false,
): Promise<number> => {
    if (!isLessonId(lessonId)) {
        io.err("A lesson id is lowercase letters, digits and dashes.")
        return 1
    }
    if (lang !== undefined && lang !== LANGUAGE) {
        io.err(`Lesson sources are ${LANGUAGE} only; --lang ${lang} is not available.`)
        return 1
    }
    if (bugs) return pullBugs(io, lessonId, cwd)
    const got = await fetchLesson(io, lessonId, {})
    if (got.kind === "failed") return 1
    const { source, dir, compose, project } = got.lesson
    const target = join(cwd, lessonId)
    if (hasFolder(target)) {
        const had = readState(target)
        io.out(
            had?.sha256 === source.sha256
                ? `Lesson ${lessonId} is already in ./${lessonId} at ${source.commit.slice(0, 10)}.`
                : `./${lessonId} already exists and is not this source; move it away and pull again.`,
        )
        return had?.sha256 === source.sha256 ? 0 : 1
    }
    const unpacked = await unpackSource(io, got.session, {
        noun: "lesson",
        source,
        target,
        dir,
        message: `"Lesson ${lessonId} source at ${source.commit.slice(0, 10)}"`,
        finish: (folder) => {
            excludeFromGit(folder)
            writeState(folder, { lessonId, commit: source.commit, sha256: source.sha256, dir, compose, project })
        },
    })
    if (!unpacked) return 1
    io.out(
        `Lesson ${lessonId} is in ./${lessonId} (source at ${source.commit.slice(0, 10)}, sha256 verified), one initial commit.`,
    )
    io.out(`Next: cd ${lessonId} && starci-relay up`)
    return 0
}

/** `starci-relay pull <lesson> --bugs`: downloads the Tim san bug pack StarCi signed (the buggy copy of the source, `bugs/source/`), checks its sha256 and listing like the source, unpacks it into `./<lesson>-bugs` and makes it a git repository with one commit. */
const pullBugs = async (io: CliIo, lessonId: string, cwd: string): Promise<number> => {
    const got = await fetchLesson(io, lessonId, { bugs: true })
    if (got.kind === "failed") return 1
    const pack = got.lesson.bugs
    if (pack === undefined) {
        io.err(`Lesson ${lessonId} has no bug pack; nothing was pulled.`)
        return 1
    }
    const { dir, compose, project } = got.lesson
    const folder = bugsFolderOf(lessonId)
    const target = join(cwd, folder)
    if (hasFolder(target)) {
        const had = readState(target)
        const same = had?.pack === "bugs" && had.sha256 === pack.source.sha256
        io.out(
            same
                ? `The bug pack of ${lessonId} is already in ./${folder} at ${pack.source.commit.slice(0, 10)}.`
                : `./${folder} already exists and is not this bug pack; move it away and pull again.`,
        )
        return same ? 0 : 1
    }
    const unpacked = await unpackSource(io, got.session, {
        noun: "bug pack",
        source: pack.source,
        target,
        dir,
        message: `"Lesson ${lessonId} bug pack at ${pack.source.commit.slice(0, 10)}"`,
        finish: (made) => {
            excludeFromGit(made)
            writeState(made, {
                lessonId,
                commit: pack.source.commit,
                sha256: pack.source.sha256,
                dir,
                compose,
                project,
                pack: "bugs",
            })
        },
    })
    if (!unpacked) return 1
    io.out(`The bug pack of ${lessonId} is in ./${folder} (sha256 verified), one initial commit.`)
    io.out(`Next: cd ${folder} && starci-relay up && starci-relay run ${lessonId} --bugs`)
    return 0
}

/** `starci-relay up|down`: docker compose of the lesson's `.docker`, composed from the signed values `pull` stored. */
export const composeLesson = async (io: CliIo, action: "up" | "down", cwd: string): Promise<number> => {
    const root = readState(cwd) === null ? join(cwd, "..") : cwd
    const state = readState(root)
    if (state === null) {
        io.err("No lesson here. Run starci-relay pull <lesson> and cd into it.")
        return 1
    }
    const verb = action === "up" ? "up -d --wait" : "down"
    const run = await io.runCommand(
        `docker compose -p ${state.project} -f ${state.compose}/docker-compose.yml ${verb}`,
        root,
        STEP_TIMEOUT_MS,
    )
    io.out(
        run.exitCode === 0
            ? `docker compose ${action}: done.`
            : `docker compose ${action} failed (exit ${run.exitCode}).`,
    )
    return run.exitCode === 0 ? 0 : 1
}

/** The guards of `--guard name=off`, checked against the scenario's list: the environment to run with, or the line that refuses. */
const guardEnvOf = (scenario: LessonScenario, guards: ReadonlyArray<string>): GuardEnvResult => {
    const pairs = guards.map((guard) => guard.split("="))
    const bad = pairs.find(([name, value]) => value !== "off" || !scenario.guards.some((item) => item.name === name))
    if (bad !== undefined)
        return {
            kind: "refused",
            line: `Guard "${bad.join("=")}" is not one of ${scenario.id}'s guards (${scenario.guards.map((g) => g.name).join(", ") || "none"}); use name=off.`,
        }
    const named = pairs.map(([name]) => scenario.guards.find((item) => item.name === name))
    return {
        kind: "env",
        env: Object.fromEntries(named.flatMap((guard) => (guard === undefined ? [] : [[guard.env, guard.off]]))),
        names: pairs.map(([name]) => String(name)),
    }
}

/** What one scenario run left: the result, how the command ended and the uploads of it. */
interface ScenarioRun {
    readonly result: ScenarioResult
    readonly exitCode: number
    readonly uploads: ReadonlyArray<PendingUpload>
}

const scenarioLogOf = (tier: string | undefined, output: string, result: ScenarioResult): string => {
    if (tier === undefined) return output.slice(-LOG_TAIL_MAX)
    return `${result.tests.length} test(s), ${result.passed ? "passed" : "failed"}`
}

/** Runs one scenario's command and reads its report; the report of an earlier run is removed first. */
const runScenario = async (input: RunScenarioInput): Promise<ScenarioRun> => {
    const { io, root, lesson, scenario, env, names, base, tier } = input
    removeFile(join(root, scenario.report))
    io.out(`Running ${scenario.id}: ${scenario.title}...`)
    const run = await io.runCommand(scenario.command, join(root, scenario.cwd), scenario.timeoutMs, env)
    const report = readText(join(root, scenario.report))
    if (report === null) io.err(`No JUnit report at ${scenario.report}: the command must write it.`)
    const result = scenarioResultOf(report === null ? [] : scenarioCasesOf(report), scenario)
    io.out(`  ${result.passed ? "passed" : "FAILED"} (exit ${run.exitCode}, ${run.durationMs} ms)`)
    ledgerLinesOf(result, lesson.invariants).forEach((line) => io.out(line))
    const ofCheck = { ...base, checkId: scenario.id }
    const log = scenarioLogOf(tier, run.output, result)
    const uploads: ReadonlyArray<PendingUpload> = [
        { mutation: "relayCheckStarted", input: { eventId: io.ids(), ...ofCheck } },
        { mutation: "relayLog", input: { eventId: io.ids(), ...ofCheck, text: log } },
        ...(result.tests.length === 0
            ? []
            : [
                  {
                      mutation: "relayCheckResult" as const,
                      input: {
                          eventId: io.ids(),
                          ...ofCheck,
                          slot: "scenario",
                          ref: `scenario:${scenario.id}`,
                          passed: result.passed && run.exitCode === 0,
                          exitCode: run.exitCode,
                          durationMs: run.durationMs,
                          commit: lesson.source.commit,
                          lessonId: lesson.lessonId,
                          scenarioId: scenario.id,
                          concepts: result.concepts,
                          guardsOff: names,
                          ...(tier === undefined ? {} : { challengeTier: tier }),
                          ...(result.why === null ? {} : { why: result.why }),
                          ...(ledgerTextOf(result) === "" || tier !== undefined
                              ? {}
                              : { ledger: ledgerTextOf(result) }),
                      },
                  },
              ]),
    ]
    return { result, exitCode: run.exitCode, uploads }
}

/** The longest received line a bug-pack result carries. */
const RECEIVED_MAX = 1000

/** The check id a bug-pack test is relayed under. */
const bugCheckIdOf = (testId: string): string => `bug:${testId}`

/** Runs one bug-pack test's command and reads its report, like a scenario; its result is relayed under `bug:<test id>` with slot `bugs` and the message of its first failing case as the received line. */
const runBugTest = async (
    io: CliIo,
    root: string,
    lesson: RelayLessonSection,
    test: LessonScenario,
    base: Readonly<Record<string, string>>,
): Promise<ScenarioRun> => {
    removeFile(join(root, test.report))
    io.out(`Running ${test.id}: ${test.title}...`)
    const run = await io.runCommand(test.command, join(root, test.cwd), test.timeoutMs)
    const report = readText(join(root, test.report))
    if (report === null) io.err(`No JUnit report at ${test.report}: the command must write it.`)
    const result = scenarioResultOf(report === null ? [] : scenarioCasesOf(report), test)
    const passed = result.passed && run.exitCode === 0
    io.out(`  ${passed ? "passed" : "FAILED"} (exit ${run.exitCode}, ${run.durationMs} ms)`)
    ledgerLinesOf(result, lesson.invariants).forEach((line) => io.out(line))
    const received = (result.why ?? result.failing[0]?.message ?? "").slice(0, RECEIVED_MAX)
    const ofCheck = { ...base, checkId: bugCheckIdOf(test.id) }
    const uploads: ReadonlyArray<PendingUpload> = [
        { mutation: "relayCheckStarted", input: { eventId: io.ids(), ...ofCheck } },
        { mutation: "relayLog", input: { eventId: io.ids(), ...ofCheck, text: run.output.slice(-LOG_TAIL_MAX) } },
        {
            mutation: "relayCheckResult" as const,
            input: {
                eventId: io.ids(),
                ...ofCheck,
                slot: "bugs",
                ref: `bugs:${test.id}`,
                passed,
                exitCode: run.exitCode,
                durationMs: run.durationMs,
                commit: lesson.bugs?.source.commit ?? lesson.source.commit,
                lessonId: lesson.lessonId,
                scenarioId: test.id,
                concepts: result.concepts,
                guardsOff: [],
                ...(result.why === null ? {} : { why: result.why }),
                ...(ledgerTextOf(result) === "" ? {} : { ledger: ledgerTextOf(result) }),
                ...(passed || received === "" ? {} : { received }),
            },
        },
    ]
    return { result, exitCode: run.exitCode, uploads }
}

/** Runs the bug-pack tests one after the other, in the order StarCi signed them. */
const runTests = async (
    io: CliIo,
    root: string,
    lesson: RelayLessonSection,
    tests: ReadonlyArray<LessonScenario>,
    base: Readonly<Record<string, string>>,
): Promise<ReadonlyArray<ScenarioRun>> => {
    const [test, ...rest] = tests
    if (test === undefined) return []
    const run = await runBugTest(io, root, lesson, test, base)
    return [run, ...(await runTests(io, root, lesson, rest, base))]
}

/** `starci-relay run <lesson> --bugs`, from the bug-pack folder (or its parent): verifies the signed manifest, runs every test of the pack it lists (the final one only once StarCi opened it) and uploads one practice result per test id. */
const runBugs = async (io: CliIo, lessonId: string, options: LessonRunOptions, cwd: string): Promise<number> => {
    const root = bugsRootOf(cwd, lessonId)
    if (!isLessonId(lessonId) || root === null) {
        io.err(`The bug pack of ${lessonId} is not here. Run starci-relay pull ${lessonId} --bugs first.`)
        return 1
    }
    if (options.guards.length > 0) {
        io.err("The bug pack runs with no guard switched off.")
        return 1
    }
    const got = await fetchLesson(io, lessonId, { bugs: true })
    if (got.kind === "failed") return 1
    const pack = got.lesson.bugs
    if (pack === undefined || pack.tests.length === 0) {
        io.err(`StarCi sent no bug pack for ${lessonId}; nothing was run.`)
        return 1
    }
    io.out(`Lesson ${lessonId} bug pack: ${pack.tests.length} test(s), signed by StarCi.`)
    pack.tests.forEach((test) => io.out(`  ${test.id}: ${test.command}   (at most ${test.timeoutMs / 1000}s)`))
    const confirmed = await confirmAndAckManifest(io, got.session, lessonId, got.manifestId, options.yes)
    if (confirmed === null) return 0
    const runs = await runTests(io, root, got.lesson, pack.tests, confirmed.base)
    const left = await flush(io, got.session, [...confirmed.acked, ...runs.flatMap((run) => run.uploads)])
    writeQueue(io.env, left)
    io.out(left.length === 0 ? "Results sent to StarCi (practice)." : `${left.length} upload(s) wait for the next run.`)
    return runs.every((run) => run.result.passed && run.exitCode === 0) ? 0 : 1
}

interface ConfirmedManifest {
    readonly base: Readonly<Record<string, string>>
    readonly acked: ReadonlyArray<PendingUpload>
}

const confirmAndAckManifest = async (
    io: CliIo,
    session: RelaySession,
    lessonId: string,
    manifestId: string,
    yes: boolean,
): Promise<ConfirmedManifest | null> => {
    if (!yes && !(await io.confirm("Run these commands on this machine?"))) {
        io.out("Nothing was run.")
        return null
    }
    const base = { taskId: `lesson:${lessonId}`, runId: io.ids() }
    const ack: PendingUpload = {
        mutation: "relayManifestAck",
        input: { eventId: io.ids(), ...base, manifestId },
    }
    const acked = await flush(io, session, [...readQueue(io.env), ack])
    writeQueue(io.env, acked)
    return { base, acked }
}
const lastOf = (result: ScenarioResult, names: ReadonlyArray<string>): LastRun => ({
    scenarioId: result.scenarioId,
    passed: result.passed,
    guardsOff: names,
    failing: result.failing,
    invariantIds: result.invariantIds,
})

/** The scenarios a run covers: the hidden ones of a tier, one named scenario, or (check) all; or the line that says why none. */
const pickScenarios = (lesson: RelayLessonSection, options: LessonRunOptions, isCheck: boolean): PickedScenarios => {
    if (options.challenge !== undefined) {
        const hidden = lesson.challenge
        return hidden?.tier === options.challenge && hidden.scenarios.length > 0
            ? { kind: "picked", scenarios: hidden.scenarios }
            : { kind: "refused", line: `StarCi sent no ${options.challenge} challenge for this lesson.` }
    }
    if (options.scenario === undefined)
        return isCheck
            ? { kind: "picked", scenarios: lesson.scenarios }
            : { kind: "refused", line: "Name the scenario: --scenario <id> (or --challenge <tier>)." }
    const one = lesson.scenarios.find((item) => item.id === options.scenario)
    return one === undefined
        ? { kind: "refused", line: `Lesson ${lesson.lessonId} has no scenario ${options.scenario}.` }
        : { kind: "picked", scenarios: [one] }
}

/** Runs the scenarios in order, the hidden files of a challenge on disk only while their scenario runs. */
const runAll = async (
    io: CliIo,
    root: string,
    lesson: RelayLessonSection,
    scenarios: ReadonlyArray<LessonScenario>,
    guards: ReadonlyArray<string>,
    base: Readonly<Record<string, string>>,
    tier: string | undefined,
): Promise<ReadonlyArray<ScenarioRun>> => {
    const [scenario, ...rest] = scenarios
    if (scenario === undefined) return []
    const guarded = guardEnvOf(scenario, guards)
    if (guarded.kind === "refused") {
        io.err(guarded.line)
        return []
    }
    const placed = tier === undefined ? [] : place(root, scenario.files)
    try {
        const run = await runScenario({
            io,
            root,
            lesson,
            scenario,
            env: guarded.env,
            names: guarded.names,
            base,
            tier,
        })
        if (tier === undefined) writeLast(root, lastOf(run.result, guarded.names))
        return [run, ...(await runAll(io, root, lesson, rest, guards, base, tier))]
    } finally {
        wipe(placed)
    }
}

const printSelectedScenarios = (
    io: CliIo,
    lessonId: string,
    scenarios: ReadonlyArray<LessonScenario>,
    challenge: string | undefined,
): void => {
    io.out(`Lesson ${lessonId}: ${scenarios.length} scenario(s), signed by StarCi.`)
    scenarios.forEach((scenario) => {
        const command = challenge === undefined ? scenario.command : "(hidden challenge command)"
        io.out(`  ${scenario.id}: ${command}   (at most ${scenario.timeoutMs / 1000}s)`)
    })
}

const validateLessonRun = (io: CliIo, lessonId: string, options: LessonRunOptions, cwd: string): string | null => {
    const root = lessonRootOf(cwd, lessonId)
    if (!isLessonId(lessonId) || root === null) {
        io.err(`Lesson ${lessonId} is not here. Run starci-relay pull ${lessonId} first.`)
        return null
    }
    if (options.challenge !== undefined && options.scenario !== undefined) {
        io.err("Use --scenario or --challenge, not both.")
        return null
    }
    return root
}

export const runLesson = async (
    io: CliIo,
    lessonId: string,
    options: LessonRunOptions,
    isCheck: boolean,
    cwd: string,
): Promise<number> => {
    if (options.bugs === true) {
        if (options.challenge !== undefined || options.scenario !== undefined) {
            io.err("Use --bugs alone, not with --scenario or --challenge.")
            return 1
        }
        return runBugs(io, lessonId, options, cwd)
    }
    const root = validateLessonRun(io, lessonId, options, cwd)
    if (root === null) return 1
    const got = await fetchLesson(io, lessonId, {
        ...(options.scenario === undefined ? {} : { scenario: options.scenario }),
        ...(options.challenge === undefined ? {} : { challenge: options.challenge }),
    })
    if (got.kind === "failed") return 1
    const picked = pickScenarios(got.lesson, options, isCheck)
    if (picked.kind === "refused") {
        io.err(picked.line)
        return 1
    }
    if (options.challenge !== undefined && options.guards.length > 0) {
        io.err("A challenge runs with every guard on.")
        return 1
    }
    printSelectedScenarios(io, lessonId, picked.scenarios, options.challenge)
    if (picked.scenarios.some((scenario) => collides(root, scenario.files))) {
        io.err("A hidden file would overwrite one of your files; nothing was run.")
        return 1
    }
    const confirmed = await confirmAndAckManifest(io, got.session, lessonId, got.manifestId, options.yes)
    if (confirmed === null) return 0
    const runs = await runAll(io, root, got.lesson, picked.scenarios, options.guards, confirmed.base, options.challenge)
    const left = await flush(io, got.session, [...confirmed.acked, ...runs.flatMap((run) => run.uploads)])
    writeQueue(io.env, left)
    io.out(left.length === 0 ? "Results sent to StarCi (practice)." : `${left.length} upload(s) wait for the next run.`)
    const done = runs.length === picked.scenarios.length && runs.every((run) => run.result.passed && run.exitCode === 0)
    return done ? 0 : 1
}

/** `starci-relay prompt <lesson> --scenario <id>`: prints the fix prompt for the learner's AI; it holds no solution. */
export const promptLesson = async (
    io: CliIo,
    lessonId: string,
    scenarioId: string | undefined,
    cwd: string,
): Promise<number> => {
    const root = lessonRootOf(cwd, lessonId)
    if (!isLessonId(lessonId) || root === null || scenarioId === undefined) {
        io.err(
            root === null
                ? `Lesson ${lessonId} is not here. Run starci-relay pull ${lessonId} first.`
                : "Name the scenario: --scenario <id>.",
        )
        return 1
    }
    const got = await fetchLesson(io, lessonId, { scenario: scenarioId })
    if (got.kind === "failed") return 1
    const prompt = fixPromptOf(got.lesson, scenarioId, readLast(root, scenarioId))
    if (prompt.kind === "none") {
        io.err(prompt.line)
        return 1
    }
    io.out("Paste this into your AI:")
    io.out("----")
    io.out(prompt.text)
    io.out("----")
    return 0
}
