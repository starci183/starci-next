import { Test } from "@nestjs/testing"
import { RelayClientError, RelayClientErrorCode } from "./errors/relay-client.error"
import { allowedConceptsOf, conceptGraphOf, explainOf, type ConceptGraph } from "./concept-graph.policy"

const CONCEPTS_YAML: string = `
schema: starci-next-seed-standard/essentials-concept-graph@1
nodes:
  - { id: request-lifecycle, term: Request lifecycle, vi: Mot request di qua he thong, oneLine: "Mot request di qua nhung o nao.", requires: [], keywords: [HTTP, status code] }
  - { id: data-modeling, term: Data modeling, vi: Thiet ke du lieu, oneLine: "Chon bang va khoa.", requires: [request-lifecycle], keywords: [primary key, unique constraint] }
  - { id: transaction-acid, term: Transaction (ACID), vi: Transaction, oneLine: "Xong het hoac khong co gi.", requires: [data-modeling], keywords: [atomicity, commit, rollback, durability] }
  - { id: timeout, term: Timeout, vi: Timeout, oneLine: "Gioi han cho cho moi loi goi.", requires: [request-lifecycle], keywords: [read timeout, deadline] }
  - { id: retry, term: Retry, vi: Thu lai, oneLine: "Thu lai loi tam thoi.", requires: [timeout], keywords: [exponential backoff, jitter, transient error] }
  - { id: idempotency-key, term: Idempotency key, vi: Khoa idempotency, oneLine: "Goi lai nhieu lan van mot ket qua.", requires: [retry, transaction-acid], keywords: [idempotent, dedup, Idempotency-Key header] }
  - { id: service-boundary, term: Service boundary, vi: Ranh gioi service, oneLine: "Moi service giu du lieu cua minh.", requires: [request-lifecycle, data-modeling], keywords: [microservices, database per service] }
  - { id: saga, term: Saga, vi: Saga, kind: pattern, oneLine: "Chuoi buoc nho, moi buoc co buoc bu.", requires: [service-boundary, transaction-acid, idempotency-key], keywords: [distributed transaction, compensating transaction, buoc bu, orchestration, choreography, saga log, recovery, pivot step] }
  - { id: race-condition, term: Race condition (lost update), vi: Race condition, oneLine: "Hai loi ghi de nhau.", requires: [transaction-acid], keywords: [lost update, check-then-act] }
  - { id: outbox, term: Transactional outbox, vi: Outbox, oneLine: "Ghi su kien cung transaction.", requires: [saga], keywords: [outbox table, relay] }
  - { id: message-queue, term: Message queue, vi: Hang doi, oneLine: "Gui viec qua hang doi.", requires: [service-boundary], keywords: [broker, dead-letter queue] }
`

const graphOf = (text: string): ConceptGraph => {
    const read = conceptGraphOf(text)
    if (read.kind !== "read") throw new RelayClientError({ code: RelayClientErrorCode.OperationFailed })
    return read.graph
}

describe("the REF RULE on the concept graph", () => {
    const graph = graphOf(CONCEPTS_YAML)
    const saga = allowedConceptsOf(graph, "saga")

    it("allows Saga's concept and its transitive requires, in teaching order, and nothing that comes later", () => {
        expect(saga.map((node) => node.id)).toEqual([
            "request-lifecycle",
            "data-modeling",
            "transaction-acid",
            "timeout",
            "retry",
            "idempotency-key",
            "service-boundary",
            "saga",
        ])
    })

    it("explains a concept by its id, term or Vietnamese name, and a keyword through its concept", () => {
        expect(explainOf(saga, "Saga")).toMatchObject({ kind: "explained", id: "saga", matchedKeyword: null })
        expect(explainOf(saga, "  buoc bu ")).toMatchObject({
            kind: "explained",
            id: "saga",
            matchedKeyword: "buoc bu",
        })
        expect(explainOf(saga, "exponential backoff")).toMatchObject({ kind: "explained", id: "retry" })
        expect(explainOf(saga, "Khoa idempotency")).toMatchObject({
            kind: "explained",
            id: "idempotency-key",
            requires: ["retry", "transaction-acid"],
        })
    })

    it("answers 'chua hoc toi' for a later concept or its keyword, never saying what it is", () => {
        ;[
            "race condition",
            "Race condition (lost update)",
            "outbox",
            "lost update",
            "message queue",
            "dead-letter queue",
            "2PC",
        ].forEach((term) => expect(explainOf(saga, term)).toEqual({ kind: "not-yet", term }))
    })

    it("allows nothing for a concept the graph does not hold, and refuses a file of another schema", () => {
        expect(allowedConceptsOf(graph, "no-such-concept")).toEqual([])
        expect(conceptGraphOf(CONCEPTS_YAML.replace("essentials-concept-graph@1", "other@1")).kind).toBe("invalid")
    })
})

const SPEC_MODULE: unique symbol = Symbol("spec.module")

beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ providers: [{ provide: SPEC_MODULE, useValue: true }] }).compile()
    expect(moduleRef.get(SPEC_MODULE)).toBe(true)
})
