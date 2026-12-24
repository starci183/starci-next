import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { isOtherConceptFlow, type KitFile } from "./project-kit.policy"

/** The files a kit copy wrote and the ones it left alone because they already exist. */
export interface KitCopy {
    /** The paths written, relative to the project folder. */
    readonly written: ReadonlyArray<string>
    /** The paths kept as they were, relative to the project folder. */
    readonly kept: ReadonlyArray<string>
}

/** The files under a folder, relative to it, in a stable order. */
const filesUnder = (root: string, relative = ""): ReadonlyArray<string> =>
    readdirSync(join(root, relative))
        .sort((a, b) => a.localeCompare(b))
        .flatMap((name) => {
            const path = relative === "" ? name : `${relative}/${name}`
            return statSync(join(root, path)).isDirectory() ? filesUnder(root, path) : [path]
        })

/** The text of a file of the project folder, or null when it is missing. */
export const readProjectFile = (cwd: string, path: string): string | null => {
    const full = join(cwd, path)
    return existsSync(full) ? readFileSync(full, "utf8") : null
}

/** Replaces the text of a file of the project folder, its folders created if needed. */
export const writeProjectFile = (cwd: string, path: string, text: string): void => {
    const full = join(cwd, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, text, "utf8")
}

/** Makes the folder a project file will be written into (the test command writes the JUnit report there). */
export const ensureFolderOf = (cwd: string, path: string): void => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true })
}

/** True when a folder exists. */
export const folderExists = (path: string): boolean => existsSync(path) && statSync(path).isDirectory()

/** The names of the top-level entries of the project folder. */
export const namesIn = (cwd: string): ReadonlyArray<string> => (existsSync(cwd) ? readdirSync(cwd) : [])

/** The text of a file outside the project folder (the kit's catalog), or null when it is missing. */
export const readFileOrNull = (path: string): string | null => (existsSync(path) ? readFileSync(path, "utf8") : null)

/** Every file of a kit folder on this machine. */
export const readKitFolder = (kitDir: string): ReadonlyArray<KitFile> =>
    filesUnder(kitDir).map((path) => ({ path, text: readFileSync(join(kitDir, path), "utf8") }))

/** Writes one file of the kit into the project folder; an existing file stays unless `force` says to replace it. */
const writeOne = (cwd: string, path: string, text: string, force: boolean): "written" | "kept" => {
    if (existsSync(join(cwd, path)) && !force) return "kept"
    writeProjectFile(cwd, path, text)
    return "written"
}

/** Writes the kit's `starci/` files and one CI template into the project folder. */
export const copyKit = (
    files: ReadonlyArray<KitFile>,
    cwd: string,
    ciFile: string,
    force: boolean,
    concepts: ReadonlySet<string> | null = null,
): KitCopy => {
    const starci = files.filter((file) => file.path.startsWith("starci/") && !isOtherConceptFlow(file.path, concepts))
    const workflow = files
        .filter((file) => file.path === `ci/${ciFile}`)
        .map((file) => ({ path: ".github/workflows/starci.yml", text: file.text }))
    const copied = [...starci, ...workflow].map((file) => ({
        path: file.path,
        result: writeOne(cwd, file.path, file.text, force),
    }))
    return {
        written: copied.filter((file) => file.result === "written").map((file) => file.path),
        kept: copied.filter((file) => file.result === "kept").map((file) => file.path),
    }
}
