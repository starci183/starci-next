import { readFileSync } from "node:fs"
import { join } from "node:path"
import { DiscoveryModule, DiscoveryService } from "@nestjs/core"
import { Test } from "@nestjs/testing"
import { parseDocument } from "yaml"
import type { EnvSource } from "@modules/platform/config"
import { rootOf } from "./kit/cli-boot"

const STACKS = join(__dirname, "../../../../.starcistacks/application-stacks.yaml")
/** Where nest-commander keeps the name of a sub-command on its class. */
const SUB_COMMAND = "CommandBuilder:Subcommand:Meta"

/** The place of the sub-command in a declared command: node, the entry, the group, the sub-command. */
const SUB_COMMAND_AT = 3

/** A command of the cli, as nest-commander runs it. */
interface RunnableCommand {
    run(args: ReadonlyArray<string>): Promise<void>
}

const isRunnable = (value: unknown): value is RunnableCommand =>
    typeof value === "object" && value !== null && "run" in value && typeof value.run === "function"

const isNamed = (command: unknown, word: unknown): boolean =>
    typeof command === "object" && command !== null && "name" in command && command.name === word

/**
 * Runs a scheduled job the way the cluster does: the command the stack declares for it, taken from the real cli root in a context of its
 * own, which closes afterwards. A command that fails rejects, as the job of the cluster would end red.
 */
export const runScheduledJob = async (name: string, env: EnvSource): Promise<void> => {
    const word = parseDocument(readFileSync(STACKS, "utf8")).getIn(["jobs", name, "command", SUB_COMMAND_AT])
    const root = await Test.createTestingModule({ imports: [rootOf(env), DiscoveryModule] }).compile()
    await root.init()
    const commands = root
        .get(DiscoveryService)
        .getProviders()
        .filter(({ metatype }) => metatype && isNamed(Reflect.getMetadata(SUB_COMMAND, metatype), word))
        .map(({ instance }): unknown => instance)
        .filter(isRunnable)
    await Promise.all(commands.map((command) => command.run([])))
    await root.close()
}
