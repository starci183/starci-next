import { CASE_TRACE_EVENT } from "@modules/platform/relay-protocol"
import { caseTraceEventOf } from "./lab-case-trace.policy"
import { caseOf, labManifestOf, type LabCase, type LabManifest } from "./lab-manifest.policy"
import { manifestYaml } from "./lab-manifest.testing"

const MANIFEST = ((): LabManifest => {
    const read = labManifestOf(manifestYaml())
    if (read.kind !== "read") throw new Error(read.problems.join("\n"))
    return read.manifest
})()

const ITEM = ((): LabCase => {
    const item = caseOf(MANIFEST, "out-of-stock")
    if (item === undefined) throw new Error("out-of-stock")
    return item
})()

const RAN_AT = "2026-11-28T08:00:00.000Z"

const fileOf = (events: ReadonlyArray<unknown>, caseId = "out-of-stock"): string => JSON.stringify({ caseId, events })

const LINE = { at_ms: 12, service: "orders", kind: "request", text: "payments.charge: POST /charges", amount: 1_200_000 }

describe("caseTraceEventOf", () => {
    it("turns the lab's file into the protocol's event, the lab's at_ms as atMs and every optional field only when it is there", () => {
        const event = caseTraceEventOf(
            MANIFEST,
            ITEM,
            RAN_AT,
            fileOf([LINE, { at_ms: 126, service: "check", kind: "db", text: "wallet sai", failed: true, status: 0 }]),
        )

        expect(event).toEqual({
            type: "case.trace",
            lessonId: "saga-compensation",
            caseId: "out-of-stock",
            ranAt: RAN_AT,
            events: [
                { atMs: 12, service: "orders", kind: "request", text: "payments.charge: POST /charges", amount: 1_200_000 },
                { atMs: 126, service: "check", kind: "db", text: "wallet sai", status: 0, failed: true },
            ],
        })
        expect(CASE_TRACE_EVENT.safeParse(event).success).toBe(true)
    })

    it("sends nothing when there is no file, it is not JSON, it names another case or it holds no timeline", () => {
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, null)).toBeNull()
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, "{ not json")).toBeNull()
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, fileOf([LINE], "flaky-undo"))).toBeNull()
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, JSON.stringify({ caseId: "out-of-stock" }))).toBeNull()
        expect(caseTraceEventOf(MANIFEST, ITEM, RAN_AT, fileOf([]))).toBeNull()
    })

    it("drops a line the protocol would refuse and keeps the rest, writing a service name as a slug", () => {
        const event = caseTraceEventOf(
            MANIFEST,
            ITEM,
            RAN_AT,
            fileOf([
                { ...LINE, kind: "log" },
                { ...LINE, text: "   " },
                { ...LINE, at_ms: -1, text: "starts before the scenario" },
                { ...LINE, service: "Orders 2", amount: 1.5, status: 1000, text: "kept without a bad amount or status" },
                "not an object",
            ]),
        )

        expect(event?.events).toEqual([
            { atMs: 0, service: "orders", kind: "request", text: "starts before the scenario", amount: 1_200_000 },
            { atMs: 12, service: "orders-2", kind: "request", text: "kept without a bad amount or status" },
        ])
    })

    it("cuts a text at the protocol's bound and a long timeline to a hundred lines, keeping its start and its end", () => {
        const many = Array.from({ length: 150 }, (_unused, index) => ({ ...LINE, at_ms: index, text: `line ${String(index)}` }))

        const event = caseTraceEventOf(MANIFEST, ITEM, RAN_AT, fileOf([{ ...LINE, text: "x".repeat(300) }, ...many]))

        expect(event?.events).toHaveLength(100)
        expect(event?.events[0]?.text).toHaveLength(200)
        expect(event?.events.at(-1)?.text).toBe("line 149")
        expect(CASE_TRACE_EVENT.safeParse(event).success).toBe(true)
    })
})
