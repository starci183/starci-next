import { watch, type FSWatcher } from "node:fs"
import { freemem, homedir } from "node:os"
import { dirname, join } from "node:path"
import type { LabHost } from "./lab.contracts"

interface WatcherOpenResult {
    readonly watcher: FSWatcher | null
    readonly cause?: unknown
}

const openFolderWatcher = (
    root: string,
    folder: string,
    names: ReadonlySet<string>,
    onChange: (path: string) => void,
): WatcherOpenResult => {
    try {
        return {
            watcher: watch(join(root, folder), (_event, name) => {
                const changed = typeof name === "string" ? join(folder, name).replaceAll("\\", "/") : null
                if (changed !== null && names.has(changed)) onChange(changed)
            }),
        }
    } catch (cause) {
        return { watcher: null, cause }
    }
}

/** The real machine as a lab sees it: its home, its free memory, its Node and a watcher of the lab's files. */
export const nodeLabHost = (): LabHost => ({
    home: () => homedir(),
    freeMemBytes: () => freemem(),
    nodeVersion: () => process.version,
    watch: (root, paths, onChange) => {
        const byFolder = new Map<string, Set<string>>()
        paths.forEach((path) => {
            const folder = dirname(path)
            byFolder.set(folder, (byFolder.get(folder) ?? new Set<string>()).add(path))
        })
        const watchers = [...byFolder].flatMap(([folder, names]): ReadonlyArray<FSWatcher> => {
            const opened = openFolderWatcher(root, folder, names, onChange)
            return opened.watcher === null ? [] : [opened.watcher]
        })
        return { close: () => watchers.forEach((watcher) => watcher.close()) }
    },
})
