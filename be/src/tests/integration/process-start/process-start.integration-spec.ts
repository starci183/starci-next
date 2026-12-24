import { EnvSource } from "@modules/platform/config"
import { LoggingModule } from "@modules/platform/logging"
import { PROCESSES, startProcess } from "../../world/process-start.client"
import { processEnvironmentOf, type AppWiring } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

/**
 * process-start (integration): every process of `be/apps` starts from its own root module and options over the real database, redis and
 * storage of the run. A module world registers its own platform, so it cannot see a module that a real process forgot.
 */
describe("process-start: every process of the back end (integration)", () => {
    let environment = new EnvSource({})
    useTestWorld({
        modules: [
            (w: AppWiring) => {
                environment = processEnvironmentOf(w)
                return LoggingModule.register({})
            },
        ],
    })

    it.each(PROCESSES)("starts %s", async (name) => {
        const consumers = await startProcess(name, environment)
        expect(consumers.length > 0).toBe(name.endsWith("-worker"))
    })
})
