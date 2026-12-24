import { join } from "node:path"
import type { CliIo } from "./relay-client.contracts"
import { readConfig } from "./device-settings.adapter"
import { isRecord, jsonOf } from "./json.mapper"
import { folderExists, readFileOrNull, readKitFolder } from "./project-kit.adapter"
import { downloadedKitOf } from "./project-kit-download.policy"
import { milestoneOfCatalog, type KitFile, type KitMilestone } from "./project-kit.policy"

/** The door of the starter kit, on StarCi's own origin. */
const KIT_PATH = "/api/relay/projects/kit"

/** The kit `init` writes from, wherever it came from. */
export interface KitSource {
    /** The files of the kit. */
    readonly files: ReadonlyArray<KitFile>
    /** Whether the source knows the milestones, so one it does not list can be refused. */
    readonly hasCatalog: boolean
    /** The named milestone, else the one a new project starts with; null when there is none. */
    readonly milestoneOf: (wanted: string | null) => KitMilestone | null
}

/** The folder of the kit in a starci-next-data checkout: `raw/projects/kit` once content is authored under raw/, else `projects/kit`. */
const kitFolderOf = (data: string): string | null =>
    [join(data, "raw", "projects", "kit"), join(data, "projects", "kit")].find((candidate) =>
        folderExists(join(candidate, "starci")),
    ) ?? null

/** The kit of a starci-next-data checkout. */
const checkoutKit = (io: CliIo, data: string): KitSource | null => {
    const kitDir = kitFolderOf(data)
    if (kitDir === null) {
        io.err(`No kit at ${join(data, "projects", "kit")}.`)
        return null
    }
    const catalog = readFileOrNull(join(kitDir, "..", "catalog.yaml"))
    return {
        files: readKitFolder(kitDir),
        hasCatalog: catalog !== null,
        milestoneOf: (wanted) => (catalog === null ? null : milestoneOfCatalog(catalog, wanted)),
    }
}

/** The stable code of a refused answer, or undefined. */
const codeOf = (bytes: Buffer): string | undefined => {
    const read = jsonOf(bytes.toString("utf8"))
    if (read.kind === "unreadable" || !isRecord(read.value)) return undefined
    const { code } = read.value
    return typeof code === "string" ? code : undefined
}

/** What the learner reads when StarCi did not hand out the kit. */
const refusalOf = (status: number, bytes: Buffer): string => {
    if (status === 0) return "StarCi could not be reached, so nothing was written. Check your connection and run init again."
    if (status === 401) return "This machine is no longer paired. Run starci-relay login, then run init again."
    if (codeOf(bytes) === "PROJECT_PREMIUM_REQUIRED")
        return "Projects need Premium, so StarCi did not hand out the kit. Nothing was written."
    return `StarCi could not hand out the kit (HTTP ${status}). Nothing was written; try again later.`
}

/** The kit StarCi hands to this paired machine, every file checked against its sha256 before anything is written. */
const downloadedKit = async (io: CliIo): Promise<KitSource | null> => {
    const config = readConfig(io.env)
    if (config.deviceToken === undefined) {
        io.err("This machine is not paired. Run starci-relay login, then run init again.")
        return null
    }
    const answer = await io.download(`${config.baseUrl}${KIT_PATH}`, config.deviceToken)
    if (answer.status !== 200) {
        io.err(refusalOf(answer.status, answer.bytes))
        return null
    }
    const read = downloadedKitOf(answer.bytes)
    if (read.kind === "unreadable") {
        io.err("What StarCi sent is not a whole kit, so nothing was written. Run init again.")
        return null
    }
    if (read.kind === "mismatch") {
        io.err(`${read.path} does not match its sha256, so nothing was written. Run init again.`)
        return null
    }
    const { files, milestones, defaultMilestone } = read.kit
    return {
        files,
        hasCatalog: milestones.length > 0,
        milestoneOf: (wanted) => {
            const id = wanted ?? defaultMilestone ?? milestones[0]?.id
            return milestones.find((milestone) => milestone.id === id) ?? null
        },
    }
}

/**
 * The kit of one `init`: a starci-next-data checkout when `--from` or `STARCI_NEXT_DATA_DIR` names one, else the kit StarCi serves to
 * this paired machine. Prints why and answers null when there is none.
 */
export const kitSourceOf = (io: CliIo, from: string | undefined): Promise<KitSource | null> => {
    const data = from ?? io.env.STARCI_NEXT_DATA_DIR
    return data === undefined ? downloadedKit(io) : Promise.resolve(checkoutKit(io, data))
}
