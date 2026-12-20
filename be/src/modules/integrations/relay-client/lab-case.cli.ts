import { eachInOrder } from "@modules/platform/primitives"
import { CASE_STASH_BRANCH_PREFIX } from "@modules/platform/relay-protocol"
import type { CheckRun, CliIo } from "./relay-client.contracts"
import { sendCaseEvent, type CaseEventSent } from "./lab-case-upload.cli"
import { caseTraceEventOf } from "./lab-case-trace.policy"
import { caseResultEventOf, caseStatusesOf, type CasesRunFacts, type LabCaseStatus } from "./lab-case.policy"
import {
    caseOf,
    casesCommandOf,
    casesOf,
    casesThroughOf,
    composeProjectOf,
    rungsOf,
    type LabCase,
    type LabManifest,
} from "./lab-manifest.policy"
import { installDeps } from "./lab-install.cli"
import { fetchDiffRung, fetchResetRung, type RungFetch } from "./lab-rung.client"
import { labWorkspaceOf, readLabCaseEvents, readLabReport, withScratchFiles, writeLabFile } from "./lab-workspace.adapter"

/**
 * The ladder case commands of a lab@2 lab: `case list`, `case run <id>`, `case diff <id>` and `case reset-to <id>`. They run in the
 * learner's own lab checkout, from the manifest of that checkout. `list` and `run` never wait on a server: the case loop is the learner's
 * practice on their own machine. `diff` and `reset-to` fetch ladder rungs from StarCi (lab-rung.client.ts): the checkout holds the base
 * rung alone, so the reference answers are never shipped with it. What happened (a run, a reset) is reported as a relay protocol event through the offline queue, so the lesson
 * page can follow along; the graded submission is a separate, signed flow (lab.cli.ts).
 */

/** How long one git command may take; they are all local. */
const GIT_TIMEOUT_MS = 60_000

/** Says one line in Vietnamese, then in English: Vietnamese is the product's first language. */
const tell = (say: (line: string) => void, vi: string, en: string): void => {
    say(vi)
    say(en)
}

/** Runs one git command in the lab, quietly; the caller decides what of its output the learner sees. */
const git = (io: CliIo, root: string, args: string): Promise<CheckRun> =>
    io.runCommand(`git ${args}`, root, GIT_TIMEOUT_MS, undefined, true)

type LabOrExit =
    | { readonly kind: "lab"; readonly root: string; readonly manifest: LabManifest }
    | { readonly kind: "exit"; readonly code: number }

/** The lab of the current folder, or the exit code after saying why there is none. */
const labOrExit = (io: CliIo, cwd: string): LabOrExit => {
    const workspace = labWorkspaceOf(cwd)
    if (workspace.kind === "found") return { kind: "lab", root: workspace.root, manifest: workspace.manifest }
    if (workspace.kind === "no-lab") {
        tell(
            io.err,
            "Khong thay starci-lab.yaml o thu muc nay hay thu muc cha. Hay dung trong thu muc lab.",
            "No starci-lab.yaml in this folder or a parent. Run this inside the lab folder.",
        )
        return { kind: "exit", code: 2 }
    }
    tell(
        io.err,
        `starci-lab.yaml o ${workspace.root} chua hop le:`,
        `starci-lab.yaml in ${workspace.root} is not valid:`,
    )
    workspace.problems.forEach((problem) => io.err(`  - ${problem}`))
    return { kind: "exit", code: 2 }
}

/** The marks a status line starts with, readable without colour. */
const MARK: Readonly<Record<LabCaseStatus["state"], string>> = { green: "[xanh]", red: "[do]  ", "not-run": "[chua]" }

/** One line of a case table: mark, kind, id and Vietnamese title. */
const caseLineOf = (manifest: LabManifest, status: LabCaseStatus): string => {
    const item = caseOf(manifest, status.id)
    const kind = item?.kind === "happy" ? "vui " : "kho "
    return `${MARK[status.state]} ${kind} ${status.id}  ${item?.title.vi ?? ""}`
}

/** The status of every case from the lab's last report. */
export const lastStatusesOf = (root: string, manifest: LabManifest): ReadonlyArray<LabCaseStatus> =>
    caseStatusesOf(casesOf(manifest), readLabReport(root, manifest)?.xml ?? null)

/** `case list`: every case in teaching order with where it stood in the last run. */
export const caseListCommand = (io: CliIo, cwd: string): number => {
    const lab = labOrExit(io, cwd)
    if (lab.kind === "exit") return lab.code
    io.out(`Lab ${lab.manifest.lab} / ${lab.manifest.lessonId}: file ban sua la ${lab.manifest.learnerFile}`)
    lastStatusesOf(lab.root, lab.manifest).forEach((status) => io.out(caseLineOf(lab.manifest, status)))
    return 0
}

/** What a run of cases came to: the test command's exit code and the facts a `case.result` carries. */
export interface CasesRun extends CasesRunFacts {
    /** The exit code the test command returned for this run; 0 when the tests passed. */
    readonly exitCode: number
}

/** The commit the lab checkout stands on (40 hex), or null when git does not say (no commit yet, or no repository). */
const headCommitOf = async (io: CliIo, root: string): Promise<string | null> => {
    const run = await git(io, root, "rev-parse HEAD")
    const head = run.output.trim()
    return run.exitCode === 0 && /^[0-9a-f]{40}$/u.test(head) ? head : null
}

/**
 * Runs a case and every case before it with the lab's cases command, then reads the report it wrote. `STARCI_CASES` carries the ids
 * as well as the `{ids}` of the template, so a lab may filter either way. `quiet` keeps the test output off the terminal (the MCP
 * speaks JSON-RPC on stdout and must print nothing else there).
 */
export const runCases = async (
    io: CliIo,
    root: string,
    manifest: LabManifest,
    id: string,
    quiet: boolean,
): Promise<CasesRun> => {
    const cases = casesThroughOf(manifest, id)
    const ranAt = new Date(io.now()).toISOString()
    const learnerCommit = await headCommitOf(io, root)
    // The env var outranks the compose file's own `name:`, so the lab's script reaches the stack the boot started under the server's
    // project name instead of starting a second one that collides on the same ports.
    const compose = { COMPOSE_PROJECT_NAME: composeProjectOf(manifest) }
    const installed = await installDeps(io, root, manifest.test.install, {
        env: compose,
        quiet,
        say: quiet ? io.err : io.out,
    })
    const run = installed.ok
        ? await io.runCommand(
              casesCommandOf(manifest, cases),
              root,
              manifest.test.timeoutMs,
              { ...compose, STARCI_CASES: cases.map((item) => item.id).join(",") },
              quiet,
          )
        : { exitCode: 1, output: "", durationMs: 0 }
    return {
        exitCode: run.exitCode,
        ranAt,
        durationMs: run.durationMs,
        learnerCommit,
        // A failed install ran no test, so an older report must not pass for this run's result.
        statuses: caseStatusesOf(cases, installed.ok ? (readLabReport(root, manifest)?.xml ?? null) : null),
    }
}

/**
 * Runs a case, then uploads its `case.result`; the run's answer does not wait on StarCi beyond one flush of the queue. A run that was not
 * green also uploads the lab's timeline of it (`case.trace`, "Chuyen vua xay ra") right behind the result, so the page can tell what
 * happened beside which conditions broke; a green run uploads nothing extra, and a lab that wrote no timeline sends none.
 */
/** Result of running a case and uploading its event. */
export interface CasesRunWithUpload extends CasesRun {
    /** Whether the case.result event was sent right away or queued for a later flush. */
    readonly upload: CaseEventSent
}

/** Runs one case and uploads its result, plus a trace when the run was not green; resolves once the upload has been sent or queued. */
export const runCaseAndReport = async (
    io: CliIo,
    root: string,
    manifest: LabManifest,
    item: LabCase,
    quiet: boolean,
): Promise<CasesRunWithUpload> => {
    const run = await runCases(io, root, manifest, item.id, quiet)
    const upload = await sendCaseEvent(io, manifest, caseResultEventOf(manifest, item, run))
    if (run.statuses.find((status) => status.id === item.id)?.state !== "green") {
        const trace = caseTraceEventOf(manifest, item, run.ranAt, readLabCaseEvents(root, manifest, new Date(run.ranAt)))
        if (trace !== null) await sendCaseEvent(io, manifest, trace)
    }
    return { ...run, upload }
}

/** Refuses an id that is no case of the lab, listing the ones there are. */
const unknownCase = (io: CliIo, manifest: LabManifest, id: string): number => {
    tell(io.err, `Khong co case ${id}.`, `There is no case ${id}.`)
    io.err(
        `  ${casesOf(manifest)
            .map((item) => item.id)
            .join(", ")}`,
    )
    return 2
}

/** `case run <id>`: the case and every case before it; exits 0 only when the asked case is green. */
export const caseRunCommand = async (io: CliIo, cwd: string, id: string): Promise<number> => {
    const lab = labOrExit(io, cwd)
    if (lab.kind === "exit") return lab.code
    const item = caseOf(lab.manifest, id)
    if (item === undefined) return unknownCase(io, lab.manifest, id)
    const run = await runCaseAndReport(io, lab.root, lab.manifest, item, false)
    io.out("")
    run.statuses.forEach((status) => {
        io.out(caseLineOf(lab.manifest, status))
        if (status.state === "red" && status.invariant !== null) io.out(`         bat bien hong: ${status.invariant}`)
    })
    const target = run.statuses.find((status) => status.id === id)
    if (target?.state === "not-run")
        tell(
            io.err,
            `Bao cao ${lab.manifest.test.report} khong co test nao gan [case:${id}].`,
            `The report ${lab.manifest.test.report} has no test tagged [case:${id}].`,
        )
    return target?.state === "green" ? 0 : 1
}

interface RungFetchSuccessTag {
    readonly kind: "rung"
}

type RungRefusal = Exclude<RungFetch, RungFetchSuccessTag>

/** Says why a rung could not be fetched: not paired, StarCi has not recorded the case green yet, or StarCi refused or was not reached. */
const rungRefused = (io: CliIo, fetched: RungRefusal, id: string): number => {
    if (fetched.kind === "unpaired") {
        tell(
            io.err,
            "Cac bac tham chieu nam tren StarCi, may nay chua ghep cap. Chay: starci-relay login",
            `The reference rungs live on StarCi and this machine is not paired. ${fetched.line}`,
        )
        return 2
    }
    if (fetched.code === "COURSE_RUNG_LOCKED") {
        tell(
            io.err,
            `StarCi chua ghi nhan ${id} xanh, nen diff chua mo. Chay lai khi co mang: starci-relay case run ${id}`,
            `StarCi has not recorded ${id} green yet, so the diff is not open. Run it again while online: starci-relay case run ${id}`,
        )
        return 1
    }
    tell(
        io.err,
        fetched.status === 0 ? "Khong ket noi duoc StarCi." : `StarCi tu choi (${fetched.code}).`,
        fetched.status === 0 ? "StarCi could not be reached." : `StarCi refused (${fetched.code}).`,
    )
    return 1
}

/**
 * `case diff <id>`: what the reference fix of the case changed in the learner file, from the rung before it to its own rung. The
 * learner's checkout holds no ladder (shipping it would hand out every answer on day 1), so both rungs come from StarCi, which serves
 * them only once it has recorded the case green for this learner. The local report is checked first so a learner who is not green yet
 * hears so at once, without a round trip; the server's record is what decides. The diff is a comparison for a learner who already
 * solved the case, never a shortcut past solving it (a learner who is stuck has `reset-to`, which says so in the history).
 */
export const caseDiffCommand = async (io: CliIo, cwd: string, id: string): Promise<number> => {
    const lab = labOrExit(io, cwd)
    if (lab.kind === "exit") return lab.code
    const item = caseOf(lab.manifest, id)
    if (item === undefined) return unknownCase(io, lab.manifest, id)
    const rungs = rungsOf(lab.manifest, id)
    if (rungs === undefined) {
        tell(
            io.err,
            `${id} la ca binh thuong khong co ban sua tham chieu.`,
            `${id} is a normal case with no reference fix.`,
        )
        return 2
    }
    const status = lastStatusesOf(lab.root, lab.manifest).find((entry) => entry.id === id)
    if (status?.state !== "green") {
        tell(
            io.err,
            `Diff cua ${id} chi mo khi case nay da xanh. Chay: starci-relay case run ${id}`,
            `The diff of ${id} opens once the case is green. Run: starci-relay case run ${id}`,
        )
        return 1
    }
    const before = await fetchDiffRung(io, lab.manifest, id, rungs.from)
    if (before.kind !== "rung") return rungRefused(io, before, id)
    const after = await fetchDiffRung(io, lab.manifest, id, rungs.to)
    if (after.kind !== "rung") return rungRefused(io, after, id)
    // Compared in a scratch folder, named by rung, so the header says which rung is which and nothing lands in the checkout.
    const diff = await withScratchFiles(
        [
            { name: `${rungs.from}.ts`, content: before.rung.content },
            { name: `${rungs.to}.ts`, content: after.rung.content },
        ],
        (dir) =>
            io.runCommand(
                `git diff --no-index --no-color -- ${rungs.from}.ts ${rungs.to}.ts`,
                dir,
                GIT_TIMEOUT_MS,
                undefined,
                true,
            ),
    )
    // `git diff --no-index` exits 1 when the files differ and 0 when they are the same; anything else is a failure.
    if (diff.exitCode !== 0 && diff.exitCode !== 1) {
        io.err(diff.output.trim())
        return 1
    }
    io.out(`Ban sua tham chieu cua ${id} (${rungs.from} -> ${rungs.to}) tren ${lab.manifest.learnerFile}:`)
    io.out(diff.output.trimEnd() === "" ? "(khong doi gi tren file nay)" : diff.output.trimEnd())
    return 0
}

/** The first free name for the saved branch: `cua-toi-luu-<id>`, then `-2`, `-3`... so an earlier save is never overwritten. */
const savedBranchOf = async (io: CliIo, root: string, id: string): Promise<string> => {
    const base = `${CASE_STASH_BRANCH_PREFIX}${id}`
    const candidates = Array.from({ length: 99 }, (_unused, index) => (index === 0 ? base : `${base}-${index + 1}`))
    let chosen: string | null = null
    await eachInOrder(candidates, async (name) => {
        if (chosen !== null) return
        if ((await git(io, root, `rev-parse --verify --quiet refs/heads/${name}`)).exitCode !== 0) chosen = name
    })
    return chosen ?? `${base}-${io.now()}`
}

/** Runs git steps in order and stops at the first that fails, saying what it printed. */
const steps = async (io: CliIo, root: string, list: ReadonlyArray<string>): Promise<boolean> => {
    let ok = true
    await eachInOrder(list, async (args) => {
        if (!ok) return
        const run = await git(io, root, args)
        if (run.exitCode !== 0) {
            io.err(`git ${args}`)
            io.err(run.output.trim())
            ok = false
        }
    })
    return ok
}

/**
 * `case reset-to <id>`: for a learner who is stuck. It first keeps their own attempt on a branch `cua-toi-luu-<id>` (uncommitted
 * changes to tracked files are committed there, so nothing they typed is lost) and writes the case's reference rung over the learner
 * file on their branch and commits it. The rung comes from StarCi (always allowed; StarCi records the reset with the branch the work
 * goes to), asked before anything moves, so an offline learner's checkout is left exactly as it was.
 * The commit names the rung, so the history says honestly where the fix came from.
 */
export const caseResetToCommand = async (io: CliIo, cwd: string, id: string): Promise<number> => {
    const lab = labOrExit(io, cwd)
    if (lab.kind === "exit") return lab.code
    if (caseOf(lab.manifest, id) === undefined) return unknownCase(io, lab.manifest, id)
    const rungs = rungsOf(lab.manifest, id)
    if (rungs === undefined) {
        tell(
            io.err,
            `${id} la ca binh thuong khong co bac tham chieu.`,
            `${id} is a normal case with no reference rung.`,
        )
        return 2
    }
    const branch = await git(io, lab.root, "symbolic-ref --quiet --short HEAD")
    if (branch.exitCode !== 0) {
        tell(
            io.err,
            "Repo dang o detached HEAD. Hay checkout nhanh cua ban truoc.",
            "The repository is on a detached HEAD. Check out your branch first.",
        )
        return 2
    }
    const current = branch.output.trim()
    const saved = await savedBranchOf(io, lab.root, id)
    // The rung is asked for FIRST: StarCi records the reset (with the branch the work is about to go to) and hands the rung, so a
    // learner who is offline or unpaired is told so with their checkout exactly as it was, and nothing is moved for a reset that
    // cannot happen.
    const fetched = await fetchResetRung(io, lab.manifest, rungs.to, {
        type: "case.reset",
        lessonId: lab.manifest.lessonId,
        caseId: id,
        stashedBranch: saved,
        at: new Date(io.now()).toISOString(),
    })
    if (fetched.kind !== "rung") {
        tell(
            io.err,
            `${lab.manifest.learnerFile} chua doi, repo giu nguyen.`,
            `${lab.manifest.learnerFile} is unchanged and so is the repository.`,
        )
        return rungRefused(io, fetched, id)
    }
    const dirty = (await git(io, lab.root, "status --porcelain --untracked-files=no")).output.trim() !== ""
    // ASCII only: the message passes through cmd.exe on Windows, whose code page may not be UTF-8.
    const message = `starci: luu bai cua toi truoc khi ve bac ${id}`
    const save = dirty
        ? [`checkout -q -b ${saved}`, `commit -q -a -m "${message}"`, `checkout -q ${current}`]
        : [`branch ${saved}`]
    if (!(await steps(io, lab.root, save))) return 1
    tell(io.out, `Da luu bai cua ban o nhanh ${saved}.`, `Your work is saved on the branch ${saved}.`)
    writeLabFile(lab.root, lab.manifest.learnerFile, fetched.rung.content)
    if (!(await steps(io, lab.root, [`add -- ${lab.manifest.learnerFile}`]))) return 1
    const unchanged = (await git(io, lab.root, `diff --cached --quiet -- ${lab.manifest.learnerFile}`)).exitCode === 0
    if (unchanged) {
        tell(
            io.out,
            `${lab.manifest.learnerFile} da giong bac ${id}; khong co gi de commit.`,
            `${lab.manifest.learnerFile} already matches the rung of ${id}; nothing to commit.`,
        )
        return 0
    }
    const commit = `commit -q -m "starci: ve bac tham chieu ${id} (${rungs.to})" -- ${lab.manifest.learnerFile}`
    if (!(await steps(io, lab.root, [commit]))) return 1
    tell(
        io.out,
        `${lab.manifest.learnerFile} gio la ban cua bac ${id}. Chay: starci-relay case run ${id}`,
        `${lab.manifest.learnerFile} is now the rung of ${id}. Run: starci-relay case run ${id}`,
    )
    return 0
}
