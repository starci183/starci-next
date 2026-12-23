import { createHash, generateKeyPairSync, sign } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import { isRecord, jsonOf } from "./json.mapper"
import { ManifestPolicy } from "./manifest.policy"
import { ProjectKitService } from "./project-kit.service"
import type { CheckRun, CliIo, DownloadResult, FetchAnswer, FetchInit } from "./relay-client.contracts"

const KEYS = generateKeyPairSync("ed25519")
const PUBLIC_PEM = KEYS.publicKey.export({ type: "spki", format: "pem" }).toString()
const TOKEN = "t".repeat(43)
const PROJECT = "7c1d2a3e-0000-4000-8000-000000000001"
const COMMIT = "a".repeat(40)
const PLAN = {
    milestone: "bf-data-and-cache",
    report: "starci/reports/junit.xml",
    concepts: ["transactions-and-isolation"],
}
const REPORT = `<testsuites>
<testcase name="[transactions-and-isolation] last item sells once" classname="t"/>
<testcase name="[idempotency] outside the milestone" classname="t"/>
</testsuites>`
const CATALOG = `milestones:
  - id: now
    concepts: [idempotency]
  - id: later
    concepts: [saga]
kinds:
  app: [now, later]
`
const KIT_YAML = 'project: "<project-id>"\nlanguage: typescript\ntest:\n  command: node --test\n'

/** A signed manifest answer of the relay. */
const manifestAnswer = (plan: unknown): FetchAnswer => {
    const checks = [{ id: "test", command: "node --test", cwd: ".", timeoutMs: 600_000 }]
    const body = { manifestId: "m-1", taskId: PROJECT, checks }
    const payload = JSON.stringify(plan === undefined ? body : { ...body, plan })
    const signature = sign(null, Buffer.from(payload, "utf8"), KEYS.privateKey).toString("base64")
    return { status: 200, text: JSON.stringify({ data: { relayManifest: { manifestId: "m-1", payload, signature } } }) }
}

/** The folder of a learner project with its kit file and, when given, a JUnit report. */
const projectOf = (report: string | null, projectId: string = PROJECT): string => {
    const cwd = mkdtempSync(join(tmpdir(), "starci-project-"))
    mkdirSync(join(cwd, "starci"), { recursive: true })
    writeFileSync(
        join(cwd, "starci", "project.yaml"),
        `project: "${projectId}"\ntest:\n  command: node --test\n  report: starci/reports/junit.xml\n`,
    )
    if (report === null) return cwd
    mkdirSync(join(cwd, "starci", "reports"), { recursive: true })
    writeFileSync(join(cwd, "starci", "reports", "junit.xml"), report)
    return cwd
}

/** A starci-next-data checkout with a two-file kit and the four CI templates. */
const dataCheckout = (): string => {
    const root = mkdtempSync(join(tmpdir(), "starci-data-"))
    const kit = join(root, "projects", "kit")
    mkdirSync(join(kit, "starci", "e2e"), { recursive: true })
    mkdirSync(join(kit, "ci"), { recursive: true })
    writeFileSync(join(kit, "starci", "project.yaml"), KIT_YAML)
    writeFileSync(join(kit, "starci", "e2e", "idempotency.md"), "# idempotency\n")
    ;["0-typescript", "1-java", "2-csharp", "3-go"].forEach((name) =>
        writeFileSync(join(kit, "ci", `${name}.yml`), `name: ${name}\n`),
    )
    return root
}

/** What a spec decides about the machine and StarCi. */
interface Setup {
    /** Whether the machine is paired. */
    readonly paired?: boolean
    /** The exit code of the test command. */
    readonly exitCode?: number
    /** Extra environment settings. */
    readonly env?: Readonly<Record<string, string>>
    /** What the kit door answers; no answer (offline) when absent. */
    readonly kit?: DownloadResult
}

interface RecordedOperation {
    readonly name: string
    readonly input: Record<string, unknown>
}

interface RecordedDownload {
    readonly url: string
    readonly bearer: string | undefined
}

/** The service, and a fake terminal and StarCi: the manifest query answers `manifest`, every upload is accepted. */
const worldOf = async (manifest: FetchAnswer, setup: Setup = {}) => {
    const home = mkdtempSync(join(tmpdir(), "starci-next-"))
    if (setup.paired !== false)
        writeFileSync(join(home, "config.json"), JSON.stringify({ baseUrl: "https://app.test", deviceToken: TOKEN }))
    const out: Array<string> = []
    const err: Array<string> = []
    const operations: Array<RecordedOperation> = []
    const commands: Array<string> = []
    const downloads: Array<RecordedDownload> = []
    let counter = 0
    const moduleRef = await Test.createTestingModule({ providers: [ProjectKitService] }).compile()
    const policy = new ManifestPolicy()
    const io: CliIo = {
        env: {
            STARCI_NEXT_HOME: home,
            STARCI_NEXT_URL: "https://app.test",
            STARCI_NEXT_MANIFEST_KEY: PUBLIC_PEM,
            ...setup.env,
        },
        isTty: () => true,
        listen: () => ({ ended: new Promise<string>(() => undefined), close: () => undefined }),
        download: (url, bearer) => {
            downloads.push({ url, bearer })
            return Promise.resolve(setup.kit ?? { status: 0, bytes: Buffer.alloc(0) })
        },
        out: (line) => out.push(line),
        err: (line) => err.push(line),
        fetch: (_url: string, init: FetchInit) => {
            const read = jsonOf(init.body)
            const record = read.kind === "read" && isRecord(read.value) ? read.value : {}
            const query = typeof record.query === "string" ? record.query : ""
            const variables = isRecord(record.variables) ? record.variables : {}
            const name = /\{ (\w+)\(/u.exec(query)?.[1] ?? ""
            operations.push({ name, input: isRecord(variables.input) ? variables.input : {} })
            return Promise.resolve(
                name === "relayManifest" ? manifest : { status: 200, text: JSON.stringify({ data: {} }) },
            )
        },
        sleep: () => Promise.resolve(),
        now: () => 0,
        ids: () => {
            counter += 1
            return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`
        },
        hostName: () => "laptop",
        platform: () => "linux",
        confirm: () => Promise.resolve(true),
        exit: () => undefined,
        verify: (payload, signature, key) => policy.verified(payload, signature, key),
        runCommand: (command: string): Promise<CheckRun> => {
            commands.push(command)
            return Promise.resolve(
                command.startsWith("git")
                    ? { exitCode: 0, output: `${COMMIT}\n`, durationMs: 1 }
                    : { exitCode: setup.exitCode ?? 0, output: "ok", durationMs: 42 },
            )
        },
    }
    return { kit: moduleRef.get(ProjectKitService), io, out, err, operations, commands, downloads }
}

describe("ProjectKitService run", () => {
    it("sends the learner's test command and the milestone, runs it, and uploads a practice result per tagged concept", async () => {
        const world = await worldOf(manifestAnswer(PLAN))

        const code = await world.kit.run(world.io, "bf-data-and-cache", true, projectOf(REPORT))

        expect(code).toBe(0)
        expect(world.operations[0]).toEqual({
            name: "relayManifest",
            input: {
                taskId: PROJECT,
                milestone: "bf-data-and-cache",
                testCommand: "node --test",
                testReport: "starci/reports/junit.xml",
            },
        })
        expect(world.operations.map((operation) => operation.name)).toEqual([
            "relayManifest",
            "relayManifestAck",
            "relayCheckStarted",
            "relayLog",
            "relayCheckResult",
        ])
        expect(world.operations[4]?.input).toMatchObject({
            taskId: PROJECT,
            checkId: "test",
            conceptId: "transactions-and-isolation",
            slot: "test",
            ref: "[transactions-and-isolation] last item sells once",
            passed: true,
            commit: COMMIT,
        })
        expect(world.commands).toEqual(["node --test", "git rev-parse HEAD"])
        expect(world.out).toContain("  transactions-and-isolation: passed (1 test(s))")
        expect(world.out.at(-1)).toBe("Results sent to StarCi (practice).")
    })

    it("reports a failing tagged test as failed, and fails the run", async () => {
        const failing = REPORT.replace('once" classname="t"/>', 'once" classname="t"><failure message="x"/></testcase>')
        const world = await worldOf(manifestAnswer(PLAN), { exitCode: 1 })

        const code = await world.kit.run(world.io, "bf-data-and-cache", true, projectOf(failing))

        expect(code).toBe(1)
        expect(world.operations.at(-1)?.input).toMatchObject({ passed: false })
    })

    it("uploads no result when no test is tagged, fails when the report is missing, and runs nothing when declined", async () => {
        const untagged = await worldOf(manifestAnswer(PLAN))
        await untagged.kit.run(untagged.io, "bf-data-and-cache", true, projectOf("<testsuites/>"))
        expect(untagged.out.some((line) => line.startsWith("No test is tagged"))).toBe(true)
        expect(untagged.operations.map((operation) => operation.name)).not.toContain("relayCheckResult")

        const missing = await worldOf(manifestAnswer(PLAN))
        const bare = projectOf(null)
        expect(await missing.kit.run(missing.io, "bf-data-and-cache", true, bare)).toBe(1)
        expect(missing.err[0]).toContain("No JUnit report")
        expect(existsSync(join(bare, "starci", "reports"))).toBe(true)

        const declined = await worldOf(manifestAnswer(PLAN))
        const io = { ...declined.io, confirm: () => Promise.resolve(false) }
        expect(await declined.kit.run(io, "bf-data-and-cache", false, projectOf(REPORT))).toBe(0)
        expect(declined.commands).toEqual([])
    })
})

describe("ProjectKitService run refusals", () => {
    it("refuses without a pairing, without a project id, and when the manifest is not a project run", async () => {
        const unpaired = await worldOf(manifestAnswer(PLAN), { paired: false })
        expect(await unpaired.kit.run(unpaired.io, "m", true, projectOf(REPORT))).toBe(1)
        expect(unpaired.err[0]).toContain("starci-relay login")

        const noId = await worldOf(manifestAnswer(PLAN))
        expect(await noId.kit.run(noId.io, "m", true, projectOf(REPORT, "<project-id>"))).toBe(1)
        expect(noId.err[0]).toContain("starci-relay init")

        const plain = await worldOf(manifestAnswer(undefined))
        expect(await plain.kit.run(plain.io, "m", true, projectOf(REPORT))).toBe(1)
        expect(plain.commands).toEqual([])
    })

    it("prints the relay's refusal, and refuses a manifest StarCi did not sign", async () => {
        const refused = await worldOf({
            status: 401,
            text: JSON.stringify({ errors: [{ extensions: { code: "RELAY_DEVICE_REVOKED" } }] }),
        })
        expect(await refused.kit.run(refused.io, "m", true, projectOf(REPORT))).toBe(1)
        expect(refused.err[0]).toContain("RELAY_DEVICE_REVOKED")

        const forged = await worldOf({
            status: 200,
            text: JSON.stringify({ data: { relayManifest: { payload: "{}", signature: "AA==" } } }),
        })
        expect(await forged.kit.run(forged.io, "m", true, projectOf(REPORT))).toBe(1)
        expect(forged.err[0]).toContain("not signed by StarCi")
        expect(forged.commands).toEqual([])
    })

    it("tells a StarCi project from another folder", async () => {
        const world = await worldOf(manifestAnswer(PLAN))

        expect(world.kit.isProject(projectOf(null))).toBe(true)
        expect(world.kit.isProject(mkdtempSync(join(tmpdir(), "starci-empty-")))).toBe(false)
    })
})

describe("ProjectKitService init", () => {
    it("copies the kit and the CI template of the language, and writes the project id and language", async () => {
        const cwd = mkdtempSync(join(tmpdir(), "starci-learner-"))
        const world = await worldOf(manifestAnswer(PLAN))

        const code = await world.kit.init(
            world.io,
            { from: dataCheckout(), project: "p-1", language: "go", force: false },
            cwd,
        )

        expect(code).toBe(0)
        const yaml = readFileSync(join(cwd, "starci", "project.yaml"), "utf8")
        expect(yaml).toContain('project: "p-1"')
        expect(yaml).toContain("language: go")
        expect(existsSync(join(cwd, "starci", "e2e", "idempotency.md"))).toBe(true)
        expect(readFileSync(join(cwd, ".github", "workflows", "starci.yml"), "utf8")).toBe("name: 3-go\n")
        expect(world.out).toContain("  wrote starci/project.yaml")
    })

    it("keeps files that exist unless forced, yet still writes a given project id", async () => {
        const cwd = mkdtempSync(join(tmpdir(), "starci-learner-"))
        const data = dataCheckout()
        const world = await worldOf(manifestAnswer(PLAN))
        await world.kit.init(world.io, { from: data, force: false }, cwd)
        writeFileSync(join(cwd, "starci", "e2e", "idempotency.md"), "mine\n")

        await world.kit.init(world.io, { from: data, project: "p-2", force: false }, cwd)

        expect(readFileSync(join(cwd, "starci", "e2e", "idempotency.md"), "utf8")).toBe("mine\n")
        expect(readFileSync(join(cwd, "starci", "project.yaml"), "utf8")).toContain('project: "p-2"')
        expect(world.out.some((line) => line.startsWith("  kept starci/e2e/idempotency.md"))).toBe(true)

        await world.kit.init(world.io, { from: data, force: true }, cwd)
        expect(readFileSync(join(cwd, "starci", "e2e", "idempotency.md"), "utf8")).toBe("# idempotency\n")
    })

    it("reads the kit from STARCI_NEXT_DATA_DIR when --from is not given", async () => {
        const cwd = mkdtempSync(join(tmpdir(), "starci-learner-"))
        const world = await worldOf(manifestAnswer(PLAN), { env: { STARCI_NEXT_DATA_DIR: dataCheckout() } })

        expect(await world.kit.init(world.io, { force: false }, cwd)).toBe(0)
        expect(existsSync(join(cwd, "starci", "project.yaml"))).toBe(true)
    })
})

describe("ProjectKitService init detection", () => {

    it("detects the language of the folder, copies the e2e flows of the current milestone only and reads the kit under raw/", async () => {
        const root = mkdtempSync(join(tmpdir(), "starci-data-"))
        const kit = join(root, "raw", "projects", "kit")
        mkdirSync(join(kit, "starci", "e2e"), { recursive: true })
        mkdirSync(join(kit, "ci"), { recursive: true })
        writeFileSync(join(kit, "starci", "project.yaml"), KIT_YAML)
        ;["idempotency", "saga"].forEach((id) => writeFileSync(join(kit, "starci", "e2e", `${id}.md`), `# ${id}\n`))
        ;["0-typescript", "1-java", "2-csharp", "3-go"].forEach((name) =>
            writeFileSync(join(kit, "ci", `${name}.yml`), `name: ${name}\n`),
        )
        writeFileSync(join(root, "raw", "projects", "catalog.yaml"), CATALOG)
        const cwd = mkdtempSync(join(tmpdir(), "starci-learner-"))
        writeFileSync(join(cwd, "pom.xml"), "<project/>")
        const world = await worldOf(manifestAnswer(PLAN))

        expect(await world.kit.init(world.io, { from: root, project: "p-3", force: false }, cwd)).toBe(0)

        expect(readFileSync(join(cwd, "starci", "project.yaml"), "utf8")).toContain("language: java")
        expect(readFileSync(join(cwd, ".github", "workflows", "starci.yml"), "utf8")).toBe("name: 1-java\n")
        expect(existsSync(join(cwd, "starci", "e2e", "idempotency.md"))).toBe(true)
        expect(existsSync(join(cwd, "starci", "e2e", "saga.md"))).toBe(false)
        expect(world.out[0]).toBe("Language java, milestone now.")

        const later = mkdtempSync(join(tmpdir(), "starci-learner-"))
        expect(await world.kit.init(world.io, { from: root, milestone: "later", language: "go", force: false }, later)).toBe(
            0,
        )
        expect(existsSync(join(later, "starci", "e2e", "saga.md"))).toBe(true)
        expect(existsSync(join(later, "starci", "e2e", "idempotency.md"))).toBe(false)
        expect(readFileSync(join(later, ".github", "workflows", "starci.yml"), "utf8")).toBe("name: 3-go\n")
    })

    it("refuses a milestone the catalog does not list", async () => {
        const root = dataCheckout()
        writeFileSync(join(root, "projects", "catalog.yaml"), CATALOG)
        const world = await worldOf(manifestAnswer(PLAN))

        const code = await world.kit.init(
            world.io,
            { from: root, milestone: "nope", force: false },
            mkdtempSync(join(tmpdir(), "starci-learner-")),
        )

        expect(code).toBe(1)
        expect(world.err[0]).toContain("No milestone nope")
    })

    it.each([
        ["an unknown language", { language: "ruby", force: false }, "Unknown language"],
        ["an invalid project id", { project: "<x>", force: false }, "project id"],
        ["a folder without a kit", { from: tmpdir(), force: false }, "No kit"],
    ])("refuses %s", async (_name, options, line) => {
        const world = await worldOf(manifestAnswer(PLAN))

        const code = await world.kit.init(world.io, options, mkdtempSync(join(tmpdir(), "starci-learner-")))

        expect(code).toBe(1)
        expect(world.err[0]).toContain(line)
    })
})

/** One file of a kit answer with the sha256 of its text. */
const kitFile = (path: string, text: string) => ({ path, text, sha256: createHash("sha256").update(text).digest("hex") })

const KIT_ANSWER = {
    files: [
        kitFile("ci/0-typescript.yml", "name: 0-typescript\n"),
        kitFile("ci/3-go.yml", "name: 3-go\n"),
        kitFile("starci/e2e/idempotency.md", "# idempotency\n"),
        kitFile("starci/e2e/saga.md", "# saga\n"),
        kitFile("starci/project.yaml", KIT_YAML),
    ],
    milestones: [
        { id: "now", concepts: ["idempotency"] },
        { id: "later", concepts: ["saga"] },
    ],
    defaultMilestone: "now",
}

const answerOf = (status: number, body: unknown): DownloadResult => ({ status, bytes: Buffer.from(JSON.stringify(body)) })

const emptyProject = (): string => mkdtempSync(join(tmpdir(), "starci-learner-"))

describe("ProjectKitService init from StarCi", () => {
    it("asks StarCi for the kit with the device token, checks it and writes the current milestone", async () => {
        const cwd = emptyProject()
        writeFileSync(join(cwd, "go.mod"), "module x\n")
        const world = await worldOf(manifestAnswer(PLAN), { kit: answerOf(200, KIT_ANSWER) })

        expect(await world.kit.init(world.io, { project: "p-1", force: false }, cwd)).toBe(0)

        expect(world.downloads).toEqual([{ url: "https://app.test/api/relay/projects/kit", bearer: TOKEN }])
        expect(world.out[0]).toBe("Language go, milestone now.")
        expect(readFileSync(join(cwd, "starci", "project.yaml"), "utf8")).toContain('project: "p-1"')
        expect(readFileSync(join(cwd, ".github", "workflows", "starci.yml"), "utf8")).toBe("name: 3-go\n")
        expect(existsSync(join(cwd, "starci", "e2e", "idempotency.md"))).toBe(true)
        expect(existsSync(join(cwd, "starci", "e2e", "saga.md"))).toBe(false)
    })

    it("keeps a file that is already there, takes a named milestone and refuses one the kit does not list", async () => {
        const cwd = emptyProject()
        mkdirSync(join(cwd, "starci", "e2e"), { recursive: true })
        writeFileSync(join(cwd, "starci", "e2e", "saga.md"), "mine\n")
        const world = await worldOf(manifestAnswer(PLAN), { kit: answerOf(200, KIT_ANSWER) })

        expect(await world.kit.init(world.io, { milestone: "later", force: false }, cwd)).toBe(0)
        expect(readFileSync(join(cwd, "starci", "e2e", "saga.md"), "utf8")).toBe("mine\n")
        expect(world.out).toContain("  kept starci/e2e/saga.md (already there; --force replaces it)")

        expect(await world.kit.init(world.io, { milestone: "nope", force: false }, emptyProject())).toBe(1)
        expect(world.err[0]).toContain("No milestone nope")
    })

    it("reads the checkout and asks StarCi nothing when --from is given", async () => {
        const world = await worldOf(manifestAnswer(PLAN), { kit: answerOf(200, KIT_ANSWER) })

        expect(await world.kit.init(world.io, { from: dataCheckout(), force: false }, emptyProject())).toBe(0)
        expect(world.downloads).toEqual([])
    })

    it.each([
        ["offline", { status: 0, bytes: Buffer.alloc(0) }, "could not be reached"],
        ["an unpaired device", answerOf(401, { code: "RELAY_DEVICE_REVOKED" }), "starci-relay login"],
        ["a learner without Premium", answerOf(403, { code: "PROJECT_PREMIUM_REQUIRED" }), "need Premium"],
        ["a server without a kit", answerOf(503, { code: "PROJECT_CHECKS_UNAVAILABLE" }), "HTTP 503"],
        ["an answer cut short", { status: 200, bytes: Buffer.from('{"files":[') }, "not a whole kit"],
        [
            "a file whose sha256 does not hold",
            answerOf(200, {
                ...KIT_ANSWER,
                files: KIT_ANSWER.files.map((file) => ({ ...file, text: `${file.text}# changed\n` })),
            }),
            "does not match its sha256",
        ],
        [
            "a path outside the project folder",
            answerOf(200, { ...KIT_ANSWER, files: [...KIT_ANSWER.files, kitFile("starci/../../evil.sh", "x")] }),
            "not a whole kit",
        ],
        ["a kit without its workflow", answerOf(200, { ...KIT_ANSWER, files: [] }), "nothing was written"],
    ])("writes nothing and says why for %s", async (_name, kit, line) => {
        const cwd = emptyProject()
        const world = await worldOf(manifestAnswer(PLAN), { kit })

        expect(await world.kit.init(world.io, { force: false }, cwd)).toBe(1)
        expect(world.err).toHaveLength(1)
        expect(world.err[0]).toContain(line)
        expect(readdirSync(cwd)).toEqual([])
    })

    it("sends an unpaired machine to the login and asks StarCi nothing", async () => {
        const world = await worldOf(manifestAnswer(PLAN), { paired: false })

        expect(await world.kit.init(world.io, { force: false }, emptyProject())).toBe(1)
        expect(world.err[0]).toContain("starci-relay login")
        expect(world.downloads).toEqual([])
    })
})
