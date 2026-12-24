import type { CliIo } from "./relay-client.contracts"
import type { InitOptions } from "./relay-client.port"
import { copyKit, namesIn, readProjectFile, writeProjectFile } from "./project-kit.adapter"
import { kitSourceOf } from "./project-kit-source.cli"
import { KIT_LANGUAGES, ciTemplateOf, languageOfFiles, projectIdValid, withIdentity } from "./project-kit.policy"

/** The file of the kit that names the project and how to run its tests. */
const KIT_CONFIG = "starci/project.yaml"

/**
 * `starci-relay init <project> [--from <dir>] [--language <l>] [--milestone <id>] [--force]` in a project folder: copies the kit's
 * `starci/` folder (the e2e flows of the current milestone only) and the CI workflow of the language into it, and writes the project id
 * and language into `starci/project.yaml`. The language is detected from the folder (go.mod, pom.xml, a .csproj, package.json) when
 * `--language` is not given; the milestone is the first one of the app kind unless `--milestone` names another. The kit comes
 * from StarCi, for a paired machine; `--from` (or `STARCI_NEXT_DATA_DIR`) reads it from a starci-next-data checkout instead.
 */
export const initProject = async (io: CliIo, options: InitOptions, cwd: string): Promise<number> => {
    const language = options.language ?? languageOfFiles(namesIn(cwd)) ?? "typescript"
    const ci = ciTemplateOf(language)
    if (ci === null) {
        io.err(`Unknown language ${language}. Use one of: ${KIT_LANGUAGES.join(", ")}.`)
        return 1
    }
    if (options.project !== undefined && !projectIdValid(options.project)) {
        io.err("The project id is not valid. Copy it from the project page.")
        return 1
    }
    const source = await kitSourceOf(io, options.from)
    if (source === null) return 1
    if (!source.files.some((file) => file.path === `ci/${ci}`) || !source.files.some((file) => file.path === KIT_CONFIG)) {
        io.err(`The kit has no ${KIT_CONFIG} or no CI workflow for ${language}, so nothing was written.`)
        return 1
    }
    const milestone = source.milestoneOf(options.milestone ?? null)
    if (options.milestone !== undefined && source.hasCatalog && milestone === null) {
        io.err(`No milestone ${options.milestone} in the catalog.`)
        return 1
    }
    const copy = copyKit(source.files, cwd, ci, options.force, milestone === null ? null : new Set(milestone.concepts))
    const yaml = readProjectFile(cwd, KIT_CONFIG)
    if (yaml !== null && (copy.written.includes(KIT_CONFIG) || options.project !== undefined))
        writeProjectFile(cwd, KIT_CONFIG, withIdentity(yaml, options.project ?? null, language))
    const milestoneSuffix = milestone === null ? "" : `, milestone ${milestone.id}`
    io.out(`Language ${language}${milestoneSuffix}.`)
    copy.written.forEach((path) => io.out(`  wrote ${path}`))
    copy.kept.forEach((path) => io.out(`  kept ${path} (already there; --force replaces it)`))
    io.out(
        "Next: fix test.command, start and endpoints in starci/project.yaml, tag tests with [concept], then run starci-relay run <milestone>.",
    )
    return 0
}
