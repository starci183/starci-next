import { Test } from "@nestjs/testing"
import { DatabaseModule, type DatabaseConnectionOptions } from "@modules/platform/database"
import { cliOptionsOf } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

/**
 * Closing connections (integration): an app that opened several named connections closes each of them. The nightly
 * `queues prune` failed after its work because the shutdown looked for a default connection nobody opened.
 */
describe("closing an app with several databases (integration)", () => {
    const opened: Array<DatabaseConnectionOptions> = []
    useTestWorld({
        modules: [
            (w) => {
                const { commerce, career } = cliOptionsOf(w).databases
                opened.push(commerce, career)
                return DatabaseModule.register({ connections: [], entities: [] })
            },
        ],
    })

    it("closes every named connection without looking for a default one", async () => {
        const app = await Test.createTestingModule({
            imports: [DatabaseModule.register({ connections: opened, entities: [] })],
        }).compile()
        await app.init()

        expect(opened).toHaveLength(2)
        await expect(app.close()).resolves.toBeUndefined()
    })
})
