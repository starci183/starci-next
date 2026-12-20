import { cpSync, existsSync, readdirSync, statSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

/** tsc emits no stylesheets: this copies every colocated `*.fragment.css` from src into dist so the built package keeps the sheets its components import. */
const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const copySheets = (dir) => {
    for (const name of readdirSync(join(root, "src", dir))) {
        const relative = join(dir, name)
        if (statSync(join(root, "src", relative)).isDirectory()) copySheets(relative)
        else if (name.endsWith(".fragment.css")) {
            const target = join(root, "dist", relative)
            if (!existsSync(dirname(target))) throw new Error(`dist has no ${dirname(relative)}: run tsc first`)
            cpSync(join(root, "src", relative), target)
        }
    }
}
copySheets("")
