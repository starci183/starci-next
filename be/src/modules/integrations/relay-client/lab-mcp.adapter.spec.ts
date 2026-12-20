import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { Test } from "@nestjs/testing"
import { mock, type MockOf } from "@starci/jest-preset"
import { LAB_MANIFEST_YAML } from "@tests/fixtures/builders/lab-manifest.builder"
import { conceptGraphOf, NOT_YET, type ConceptGraphRead } from "./concept-graph.policy"
import { RelayClientError, RelayClientErrorCode } from "./errors/relay-client.error"
import { jsonOf } from "./json.mapper"
import type { HintLedger } from "./lab-case.policy"
import { labManifestOf, type LabManifest } from "./lab-manifest.policy"
import { INSPECT_TEXT_MAX, labMcpInstructionsOf, labMcpServerOf, type LabMcpDeps } from "./lab-mcp.adapter"

const CONCEPTS_YAML = `
schema: starci-next-seed-standard/essentials-concept-graph@1
nodes:
  - { id: transaction-acid, term: Transaction (ACID), vi: Transaction, oneLine: "All or nothing.", requires: [], keywords: [rollback] }
  - { id: saga, term: Saga, vi: Saga, kind: pattern, oneLine: "Small steps, each with a compensation.", requires: [transaction-acid], keywords: [compensating transaction] }
  - { id: outbox, term: Transactional outbox, vi: Outbox, oneLine: "Write the event in the same transaction.", requires: [saga], keywords: [outbox table] }
`

const REPORT_XML = `<testsuites><testsuite name="lab">
<testcase name="[case:checkout-in-stock] confirms the order"/>
<testcase name="[case:out-of-stock] gives the money back"><failure>[invariant:money-back] expected 100, got 0</failure></testcase>
</testsuite></testsuites>`

const INSTRUCTIONS: unique symbol = Symbol("spec.lab-mcp-instructions")
const SERVER: unique symbol = Symbol("spec.lab-mcp-server")

const manifestOf = (): LabManifest => {
    const read = labManifestOf(LAB_MANIFEST_YAML)
    if (read.kind !== "read") throw new RelayClientError({ code: RelayClientErrorCode.UnsafePath })
    return read.manifest
}

/** What a tool call answers. */
type ToolAnswer = Awaited<ReturnType<Client["callTool"]>>

/** The text of the first content block of a tool answer. */
const textOf = (result: ToolAnswer): string => {
    const content: unknown = result.content
    const first: unknown = Array.isArray(content) ? content[0] : undefined
    return typeof first === "object" && first !== null && "text" in first && typeof first.text === "string" ? first.text : ""
}

/** The parsed JSON of a tool answer; null when the text is not JSON. */
const answerOf = (result: ToolAnswer): unknown => {
    const read = jsonOf(textOf(result))
    return read.kind === "read" ? read.value : null
}

interface World {
    readonly client: Client
    readonly deps: MockOf<LabMcpDeps>
}

/** A lab MCP server built through Nest over doubles, connected to an in-memory client. */
const worldOf = async (
    concepts: ConceptGraphRead | null,
    hints: HintLedger = {},
    report: string | null = REPORT_XML,
): Promise<World> => {
    const deps = mock<LabMcpDeps>({ manifest: manifestOf(), concepts, version: "1.2.3" })
    const ledger = { current: hints }
    deps.readHints.mockImplementation(() => ledger.current)
    deps.writeHints.mockImplementation((next) => {
        ledger.current = next
    })
    deps.readReport.mockReturnValue(report === null ? null : { xml: report, writtenAt: "2026-03-04T05:06:07.000Z" })
    deps.now.mockReturnValue("2026-03-04T05:06:08.000Z")
    deps.sendEvent.mockResolvedValue("sent")
    deps.get.mockResolvedValue({ status: 200, text: "x".repeat(INSPECT_TEXT_MAX + 10) })
    deps.runCase.mockResolvedValue({
        exitCode: 1,
        durationMs: 900,
        ranAt: "2026-03-04T05:06:07.000Z",
        learnerCommit: null,
        statuses: [],
        upload: "queued",
    })
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: SERVER, useFactory: () => labMcpServerOf(deps) }],
    }).compile()
    const server = moduleRef.get<ReturnType<typeof labMcpServerOf>>(SERVER)
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    const client = new Client({ name: "spec", version: "0.0.0" })
    await server.connect(serverSide)
    await client.connect(clientSide)
    return { client, deps }
}

const graph = (): ConceptGraphRead => conceptGraphOf(CONCEPTS_YAML)

describe("labMcpInstructionsOf", () => {
    it("names the lab, lesson, learner file, and REF RULE", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [{ provide: INSTRUCTIONS, useValue: labMcpInstructionsOf }],
        }).compile()
        const instructionsOf = moduleRef.get<typeof labMcpInstructionsOf>(INSTRUCTIONS)

        const text = instructionsOf(manifestOf(), null)
        expect(text).toContain("shop-giay")
        expect(text).toContain("services/orders/src/checkout.ts")
        expect(text).toContain("REF RULE: name only these concepts and their words: saga.")
    })

    it("lists the allowed concepts with their keywords when the graph is read", () => {
        const read = graph()
        expect(read.kind).toBe("read")

        const text = labMcpInstructionsOf(manifestOf(), [
            { id: "saga", term: "Saga", vi: "Saga", oneLine: "steps", requires: [], keywords: ["compensating transaction"] },
        ])

        expect(text).toContain("REF RULE: name only these concepts and their words: Saga, compensating transaction.")
    })
})

describe("labMcpServerOf context", () => {
    it("serves its version and the seven lab tools", async () => {
        const world = await worldOf(graph())

        expect(world.client.getServerVersion()).toEqual({ name: "starci-lab-shop-giay", version: "1.2.3" })
        const tools = await world.client.listTools()
        expect(tools.tools.map((tool) => tool.name).sort((a, b) => a.localeCompare(b))).toEqual([
            "case_list",
            "case_run",
            "case_status",
            "explain",
            "hint",
            "inspect",
            "lesson_context",
        ])
    })

    it("answers the lesson context with the allowed concepts of the lesson only", async () => {
        const world = await worldOf(graph())

        const context = answerOf(await world.client.callTool({ name: "lesson_context", arguments: {} }))

        expect(context).toMatchObject({
            lab: "shop-giay",
            lessonId: "saga-compensation",
            learnerFile: "services/orders/src/checkout.ts",
            inspect: [{ id: "wallet", url: "http://localhost:4002/wallets/{customerId}" }],
            cases: [
                { id: "checkout-in-stock", kind: "happy", chaos: null },
                { id: "out-of-stock", kind: "unhappy", hintLevels: 3, explain: ["saga"], inspect: ["wallet"] },
            ],
        })
        expect(JSON.stringify(context)).not.toContain("outbox")
    })

    it("says why there are no allowed concepts when the graph is missing or unreadable", async () => {
        const missing = await worldOf(null)
        const context = answerOf(await missing.client.callTool({ name: "lesson_context", arguments: {} }))
        expect(context).toMatchObject({ allowedConcepts: [] })
        expect(JSON.stringify(context)).toContain("The concept graph of this lab is missing")

        const broken = await worldOf({ kind: "invalid", problem: "line 3: bad indent" })
        const explained = await broken.client.callTool({ name: "explain", arguments: { term: "saga" } })
        expect(explained.isError).toBe(true)
        expect(textOf(explained)).toContain("unreadable: line 3: bad indent")
    })

    it("lists every case with its state in the last run and the hints opened", async () => {
        const world = await worldOf(graph(), { "out-of-stock": 2 })

        expect(answerOf(await world.client.callTool({ name: "case_list", arguments: {} }))).toMatchObject({
            reportWrittenAt: "2026-03-04T05:06:07.000Z",
            cases: [
                { id: "checkout-in-stock", kind: "happy", state: "green", hintsOpened: 0 },
                { id: "out-of-stock", kind: "unhappy", state: "red", hintsOpened: 2 },
            ],
        })
    })

})

describe("labMcpServerOf case tools", () => {
    it("runs a known case and refuses an unknown one with the case ids", async () => {
        const world = await worldOf(graph())

        const run = answerOf(await world.client.callTool({ name: "case_run", arguments: { id: "out-of-stock" } }))
        expect(run).toEqual({ id: "out-of-stock", exitCode: 1, durationMs: 900, cases: [], reported: "queued" })
        expect(world.deps.runCase).toHaveBeenCalledWith(expect.objectContaining({ id: "out-of-stock" }))

        const unknown = await world.client.callTool({ name: "case_run", arguments: { id: "nope" } })
        expect(unknown.isError).toBe(true)
        expect(textOf(unknown)).toBe("No case nope. Cases: checkout-in-stock, out-of-stock")
    })

    it("tells the status of one case from the last report, and not-run before any report", async () => {
        const world = await worldOf(graph())
        const status = answerOf(await world.client.callTool({ name: "case_status", arguments: { id: "out-of-stock" } }))
        expect(status).toMatchObject({ reportWrittenAt: "2026-03-04T05:06:07.000Z", state: "red" })

        const empty = await worldOf(graph(), {}, null)
        expect(
            answerOf(await empty.client.callTool({ name: "case_status", arguments: { id: "out-of-stock" } })),
        ).toMatchObject({ reportWrittenAt: null, state: "not-run" })
        const unknown = await empty.client.callTool({ name: "case_status", arguments: { id: "nope" } })
        expect(unknown.isError).toBe(true)
    })

})

describe("labMcpServerOf inspect", () => {
    it("inspects a declared view with its params and cuts a long body", async () => {
        const world = await worldOf(graph())

        const answer = answerOf(
            await world.client.callTool({ name: "inspect", arguments: { id: "wallet", params: { customerId: "c-1" } } }),
        )

        expect(world.deps.get).toHaveBeenCalledWith("http://localhost:4002/wallets/c-1")
        expect(answer).toMatchObject({ url: "http://localhost:4002/wallets/c-1", status: 200 })
        expect(answer).toHaveProperty("body", "x".repeat(INSPECT_TEXT_MAX))
    })

    it("refuses an unknown view, bad params and a stack that does not answer", async () => {
        const world = await worldOf(graph())

        const unknown = await world.client.callTool({ name: "inspect", arguments: { id: "stock", params: {} } })
        expect(textOf(unknown)).toBe("No view stock. Views: wallet")
        const missing = await world.client.callTool({ name: "inspect", arguments: { id: "wallet", params: {} } })
        expect(textOf(missing)).toBe("Params: missing customerId; not id-shaped none.")
        const invalid = await world.client.callTool({
            name: "inspect",
            arguments: { id: "wallet", params: { customerId: "../../etc" } },
        })
        expect(textOf(invalid)).toBe("Params: missing none; not id-shaped customerId.")

        world.deps.get.mockResolvedValue({ status: 0, text: "" })
        const down = await world.client.callTool({ name: "inspect", arguments: { id: "wallet", params: { customerId: "c-1" } } })
        expect(down.isError).toBe(true)
        expect(textOf(down)).toBe("http://localhost:4002/wallets/c-1 did not answer. Is the lab's stack up?")
    })

})

describe("labMcpServerOf hint and explain", () => {
    it("opens the next hint level, records it and reports a case.hint event", async () => {
        const world = await worldOf(graph())

        const answer = answerOf(
            await world.client.callTool({ name: "hint", arguments: { caseId: "out-of-stock", level: 1 } }),
        )

        expect(answer).toMatchObject({ caseId: "out-of-stock", level: 1, hint: "Hint 1" })
        expect(world.deps.writeHints).toHaveBeenCalledWith({ "out-of-stock": 1 })
        expect(world.deps.sendEvent).toHaveBeenCalledWith({
            type: "case.hint",
            lessonId: "saga-compensation",
            caseId: "out-of-stock",
            level: 1,
            at: "2026-03-04T05:06:08.000Z",
        })
    })

    it("shows an open level again for free and reports the hint event at the level opened", async () => {
        const world = await worldOf(graph(), { "out-of-stock": 2 })

        const again = answerOf(await world.client.callTool({ name: "hint", arguments: { caseId: "out-of-stock", level: 1 } }))
        expect(again).toMatchObject({ level: 1, hint: "Hint 1" })
        expect(world.deps.sendEvent).not.toHaveBeenCalled()

        await world.client.callTool({ name: "hint", arguments: { caseId: "out-of-stock", level: 3 } })
        expect(world.deps.sendEvent).toHaveBeenCalledWith(expect.objectContaining({ level: 3 }))
    })

    it("refuses a hint of a happy case, a skipped level and an unknown case", async () => {
        const world = await worldOf(graph())

        const happy = await world.client.callTool({ name: "hint", arguments: { caseId: "checkout-in-stock", level: 1 } })
        expect(textOf(happy)).toBe("checkout-in-stock is a happy case; it has no hints.")
        const locked = await world.client.callTool({ name: "hint", arguments: { caseId: "out-of-stock", level: 3 } })
        expect(textOf(locked)).toBe("Open level 1 first.")
        const unknown = await world.client.callTool({ name: "hint", arguments: { caseId: "nope", level: 1 } })
        expect(unknown.isError).toBe(true)
        expect(world.deps.writeHints).not.toHaveBeenCalled()
    })

    it("explains a term the lesson reached and answers not yet for a later one", async () => {
        const world = await worldOf(graph())

        expect(answerOf(await world.client.callTool({ name: "explain", arguments: { term: "rollback" } }))).toMatchObject({
            kind: "explained",
            id: "transaction-acid",
        })
        expect(answerOf(await world.client.callTool({ name: "explain", arguments: { term: "outbox table" } }))).toEqual({
            term: "outbox table",
            answer: NOT_YET,
        })
    })
})
