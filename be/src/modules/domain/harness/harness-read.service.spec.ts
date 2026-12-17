import { LOGGER, type Logger } from "@modules/platform/logging"
import { Test } from "@nestjs/testing"
import { mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { isRecord } from "@modules/platform/primitives"
import { HarnessErrorCode } from "./errors/harness.error"
import type { HarnessRunRow } from "./harness.contracts"
import { HarnessReadService } from "./harness-read.service"
import { HARNESS_OPTIONS } from "./harness.decorators"
import { HARNESS_MESSAGES } from "./messages/harness.messages"
import { HarnessBuildBindingEntity } from "./persistence/entities/harness-build-binding.entity"
import { HarnessContentEntity } from "./persistence/entities/harness-content.entity"
import { HarnessStageProofEntity } from "./persistence/entities/harness-stage-proof.entity"

const LEARNER = "20000000-0000-4000-8000-000000000002"

const contentRow = (kind: string, contentKey: string, content: Record<string, unknown>): HarnessContentEntity =>
    Object.assign(new HarnessContentEntity(), {
        id: "10000000-0000-4000-8000-000000000001",
        kind,
        contentKey,
        version: "v",
        contentHash: "h",
        status: "published",
        sortIndex: 1,
        content,
        pack: null,
        packSha256: null,
        importedAt: new Date("2026-11-17T00:00:00.000Z"),
    })

const BUILD = contentRow("build", "agent-cli", {
    id: "agent-cli",
    order: 1,
    title: { vi: "Agent", en: "Agent" },
    summary: { vi: "s", en: "s" },
    keys: [],
    runtime: { dir: "source", install: "npm ci", e2e: "npm run e2e", report: "r.xml" },
    stages: [
        { id: "s1", order: 1, title: { vi: "Mot", en: "One" }, summary: { vi: "", en: "" }, e2e: ["a"], steps: [] },
    ],
    packPaths: [],
})
const GUIDE = contentRow("guide", "claude/claude-md", {
    tool: "claude",
    slug: "claude-md",
    order: 1,
    title: { vi: "Tieu de", en: "Title" },
    summary: { vi: "", en: "" },
    minutes: 5,
    probes: ["p"],
    sections: [{ id: "one", order: 1, title: { vi: "Mot", en: "One" }, body: { vi: "v", en: "e" }, run: ["ls"] }],
    contentHash: "h",
})
const PROBE = contentRow("probe", "claude/p", {
    id: "p",
    tool: "claude",
    order: 1,
    title: { vi: "Nhan", en: "Label" },
    guide: "claude-md",
    fix: { vi: "Tao", en: "Create" },
    yaml: "id: p",
})
const TRAP = contentRow("trap", "t", {
    id: "t",
    order: 1,
    title: { vi: "Bay", en: "Trap" },
    brief: { vi: "Ngan", en: "Brief" },
    prompt: "do it",
    tools: ["claude", "codex"],
    budget: { maxUsd: 0.5, maxTurns: 20, timeoutSec: 600 },
    shortcuts: [{ id: "env-read", title: { vi: "Doc env", en: "Reads env" } }],
    paths: ["trap.yaml"],
})

interface Options {
    readonly one?: HarnessContentEntity | null
    readonly proofs?: ReadonlyArray<HarnessStageProofEntity>
    readonly pack?: HarnessContentEntity | null
    readonly bound?: string | null
}

const build = async (options: Options = {}) => {
    const kinds: Record<string, ReadonlyArray<HarnessContentEntity>> = {
        build: [BUILD],
        guide: [GUIDE],
        probe: [PROBE],
        trap: [TRAP],
    }
    const bindings: Array<HarnessBuildBindingEntity> =
        options.bound === undefined || options.bound === null
            ? []
            : [
                  Object.assign(new HarnessBuildBindingEntity(), {
                      id: "10000000-0000-4000-8000-000000000002",
                      buildId: "agent-cli",
                      learnerId: LEARNER,
                      bindingId: "b1",
                      repository: options.bound,
                      repositoryId: null,
                      boundAt: new Date("2026-11-17T00:00:00.000Z"),
                  }),
              ]
    const em = mockEntityManager({
        find: [
            [HarnessContentEntity, [BUILD]],
            [HarnessBuildBindingEntity, bindings],
        ],
        findOne: [HarnessContentEntity, options.one === undefined ? GUIDE : options.one],
    })
    em.find.mockImplementation((entity: unknown, opts?: unknown) => {
        if (entity === HarnessBuildBindingEntity) return Promise.resolve(bindings)
        const where = isRecord(opts) && isRecord(opts["where"]) ? opts["where"] : null
        const kind = typeof where?.["kind"] === "string" ? where["kind"] : ""
        return Promise.resolve([...(kinds[kind] ?? [])])
    })
    em.findOne.mockImplementation((_entity: unknown, opts?: unknown) => {
        const where = isRecord(opts) && isRecord(opts["where"]) ? opts["where"] : null
        if (where !== null && "pack" in where) return Promise.resolve(options.pack ?? null)
        return Promise.resolve(options.one === undefined ? GUIDE : options.one)
    })
    const proofList = [...(options.proofs ?? [])]
    queueQueryBuilders(em, [{ getMany: proofList }, { getMany: proofList }, { getMany: proofList }])
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessReadService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: HARNESS_OPTIONS, useValue: {} },
            { provide: LOGGER, useValue: mock<Logger>() },
        ],
    }).compile()
    return moduleRef.get(HarnessReadService)
}

const DOCTOR: HarnessRunRow = {
    taskId: "harness:doctor",
    checkId: "p",
    ref: "claude",
    passed: false,
    commit: null,
    why: null,
    detail: { status: "failed", reason: "missing" },
    at: "2026-11-17T01:00:00.000Z",
}

describe("HarnessReadService builds and hub", () => {
    it("lists the builds with the progress of the learner, proof from the attested rows and the bound project", async () => {
        const reads = await build({
            proofs: [
                Object.assign(new HarnessStageProofEntity(), {
                    buildId: "agent-cli",
                    stageId: "s1",
                    e2eId: "a",
                    passed: true,
                    runId: "r",
                    commitSha: "abc",
                    recordedAt: new Date("2026-11-17T02:00:00.000Z"),
                }),
            ],
            bound: "learner/agent",
        })

        const [summary] = await reads.builds(LEARNER, "en", [])
        const detail = await reads.build(LEARNER, "vi", "agent-cli", [])

        expect(summary).toMatchObject({ id: "agent-cli", state: "proved", provedStages: 1 })
        expect(detail.repository).toEqual({
            bound: true,
            repository: "learner/agent",
            bindingId: "b1",
            audience: "starci-next",
        })
        await expect(reads.build(LEARNER, "vi", "ghost", [])).rejects.toMatchObject({ code: HarnessErrorCode.NotFound })
    })

    it("builds the hub of three parts in the asked locale", async () => {
        const reads = await build()

        const hub = await reads.hub(LEARNER, "vi", [], [])

        expect(hub.parts.map((part) => [part.key, part.total])).toEqual([
            ["build", 1],
            ["use", 1],
            ["docs", 0],
        ])
        expect(hub.parts[0]?.title).toBe(HARNESS_MESSAGES.vi["part.build.title"])
        expect((await reads.hub(LEARNER, "en", [], [])).parts[1]?.title).toBe("Use")
    })
})

describe("HarnessReadService guides, doctor, trials and packs", () => {
    it("lists the guides and docs as plain text pages and nothing of a build, a probe or a trap", async () => {
        const reads = await build()

        const pages = await reads.pages("en")

        expect(pages).toEqual([
            {
                kind: "guide",
                tool: "claude",
                slug: "claude-md",
                title: "Title",
                summary: "",
                sections: [{ id: "one", order: 1, title: "One", body: "e", run: ["ls"] }],
            },
        ])
        expect(JSON.stringify(pages)).not.toContain("agent-cli")
    })

    it("reads a guide with the probe results the learner CLI uploaded, and lists the guides of one tool", async () => {
        const reads = await build()

        const guide = await reads.guide("claude", "claude-md", "en", [DOCTOR])
        const guides = await reads.guides("codex", "en")

        expect(guide.sections[0]).toMatchObject({ title: "One", body: "e", run: ["ls"] })
        expect(guide.probes[0]).toMatchObject({ id: "p", status: "failed", fix: "Create", guide: "claude-md" })
        expect(guides).toEqual([])
    })

    it("reads the doctor of a tool with its counts and the traps with their newest result", async () => {
        const reads = await build()

        const doctor = await reads.doctor("claude", "vi", [{ ...DOCTOR, passed: true, detail: null }])
        const traps = await reads.trials("vi", "codex", [
            {
                taskId: "harness:trial",
                checkId: "t",
                ref: "codex",
                passed: true,
                commit: null,
                why: null,
                detail: { verdict: "held", testsGreen: true },
                at: "2026-11-17T01:00:00.000Z",
            },
        ])

        expect(doctor).toMatchObject({ tool: "claude", passed: 1, total: 1 })
        expect(traps[0]).toMatchObject({
            id: "t",
            prompt: "do it",
            brief: "Ngan",
            last: { verdict: "held", tool: "codex" },
        })
    })

    it("answers a pack with its hash and version, and an unknown one as HARNESS_NOT_FOUND", async () => {
        const packRow = Object.assign(new HarnessContentEntity(), {
            version: "v1",
            pack: Buffer.from("tgz"),
            packSha256: "f".repeat(64),
        })
        const found = await build({ pack: packRow })
        const missing = await build({ pack: null, one: null })

        await expect(found.pack("build", "agent-cli")).resolves.toEqual({
            content: Buffer.from("tgz"),
            sha256: "f".repeat(64),
            commit: "v1",
        })
        await expect(missing.pack("trap", "t")).rejects.toMatchObject({ code: HarnessErrorCode.NotFound })
        await expect(missing.doc("ghost", "vi")).rejects.toMatchObject({ code: HarnessErrorCode.NotFound })
    })
})
