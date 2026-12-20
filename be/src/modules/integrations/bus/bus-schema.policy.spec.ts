import { Test } from "@nestjs/testing"

import { outboxSchemaOf } from "./bus-schema.policy"

const POLICY: unique symbol = Symbol("integrations.bus.schema-policy")
const policies = { outboxSchemaOf }

const build = async (): Promise<typeof policies> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: POLICY, useFactory: () => policies }],
    }).compile()
    return moduleRef.get<typeof policies>(POLICY)
}

describe("outboxSchemaOf", () => {
    let subject: typeof policies

    beforeEach(async () => {
        subject = await build()
    })

    it("answers the schema of the connection the transaction runs on", () => {
        expect(subject.outboxSchemaOf({ connection: { options: { schema: "career" } } }, "public")).toBe("career")
    })

    it.each([
        ["a handle with no connection", { query: "select 1" }],
        ["a connection with no schema", { connection: { options: {} } }],
        ["an empty schema", { connection: { options: { schema: "" } } }],
        ["a value that is no handle", "tx"],
    ])("falls back to the store's own schema for %s", (_case, manager) => {
        expect(subject.outboxSchemaOf(manager, "public")).toBe("public")
    })
})
