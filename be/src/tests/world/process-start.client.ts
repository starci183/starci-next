import { readdirSync } from "node:fs"
import { join } from "node:path"
import type { DynamicModule } from "@nestjs/common"
import { Test, type TestingModule } from "@nestjs/testing"
import type { MessageTransportAdapter } from "@starci/bus"
import { BUS_TRANSPORT } from "@modules/integrations/bus"
import type { EnvSource } from "@modules/platform/config"

/** Every process of the back end has its folder here. */
const APPS = join(__dirname, "../../../apps")

/** The processes of the back end, read from the folders of `be/apps`, so that a new one is started here without being named. */
export const PROCESSES: ReadonlyArray<string> = readdirSync(APPS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)

/** What `kit/<process>-boot.ts` offers: the root module `main.ts` boots. */
interface ProcessKit {
    readonly rootOf: (env: EnvSource) => DynamicModule
}

/** Takes the network from the real NATS adapter, once Nest has built it with everything it needs; answers the consumers that subscribe. */
const withoutNats = (root: TestingModule): Array<string> => {
    const consumers: Array<string> = []
    const transport = root.get<MessageTransportAdapter>(BUS_TRANSPORT, { strict: false })
    Object.assign(transport, {
        connect: () => Promise.resolve(),
        close: () => Promise.resolve(),
        publishBatch: () => Promise.resolve(),
        subscribe: (_topic: string, consumerName: string) => {
            consumers.push(consumerName)
            return Promise.resolve({ unsubscribe: () => Promise.resolve() })
        },
    } satisfies MessageTransportAdapter)
    return consumers
}

/**
 * Starts a process as its `main.ts` does, up to the point where an api would listen: the real root module, the options read from the
 * environment, and every start hook. Only the NATS server is not there. Closes it again and answers the consumers it subscribed.
 */
export const startProcess = async (name: string, env: EnvSource): Promise<ReadonlyArray<string>> => {
    // A process without a kit fails here, so a new one has to bring its own.
    const { rootOf } = jest.requireActual<ProcessKit>(`./kit/${name}-boot`)
    const root = await Test.createTestingModule({ imports: [rootOf(env)] }).compile()
    const consumers = name.endsWith("-worker") ? withoutNats(root) : []
    const app = name.endsWith("-api") ? root.createNestApplication({ rawBody: true }) : root
    await app.init()
    await app.close()
    return consumers
}
