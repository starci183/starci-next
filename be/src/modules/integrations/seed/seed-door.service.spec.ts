import { PassThrough, Readable } from "node:stream"
import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import type { StoreAdapter } from "@starci/seed"
import { DATABASE_STORE } from "./seed.decorators"
import { SeedDoorService } from "./seed-door.service"

describe("SeedDoorService", () => {
    it("serves the describe verb against the injected store and writes the protocol answer", async () => {
        const store = mock<StoreAdapter>()
        store.describe.mockResolvedValue({
            sets: [],
            purposes: ["seed-standard"],
            canExport: false,
            canImport: true,
            cannot: [],
        })
        const moduleRef = await Test.createTestingModule({
            providers: [SeedDoorService, { provide: DATABASE_STORE, useValue: store }],
        }).compile()
        const door = moduleRef.get(SeedDoorService)
        const chunks: Array<string> = []
        const output = new PassThrough()
        output.on("data", (chunk: Buffer) => chunks.push(chunk.toString("utf8")))

        const exitCode = await door.serve(["describe"], Readable.from([]), output)

        expect(exitCode).toBe(0)
        expect(store.describe).toHaveBeenCalledTimes(1)
        expect(chunks.join("")).toContain("seed-standard")
    })
})
