import { createInterface } from "node:readline"
import type { Readable, Writable } from "node:stream"
import { Injectable } from "@nestjs/common"
import { serveStore, type StoreAdapter } from "@starci/seed"
import { InjectDatabaseStore } from "./seed.decorators"

@Injectable()
/**
 * The seed door of the database store: serves the store over the line protocol `starci/data-entries` (contexts/project/data/seed-door.yaml), the
 * command the bring-up loader runs to write a pinned standard into the app. One answer per line on the output, entry lines on the
 * input, the exit code the protocol returns.
 */
export class SeedDoorService {
    constructor(@InjectDatabaseStore() private readonly store: StoreAdapter) {}

    /** Serves one verb (`describe`, `export`, `import`, `identity`) and answers the exit code. */
    serve(args: ReadonlyArray<string>, input: Readable, output: Writable): Promise<number> {
        // Every line serveStore writes carries the protocol mark, so the loader finds the answer among the logs the framework writes.
        return serveStore(this.store, {
            args,
            lines: createInterface({ input, crlfDelay: Infinity }),
            write: (line) => {
                output.write(`${line}\n`)
            },
        })
    }

    /** Serves one verb over `process.stdin` and `process.stdout` and records the protocol exit code on `process.exitCode`. */
    async serveCli(args: ReadonlyArray<string>): Promise<void> {
        process.exitCode = await this.serve(args, process.stdin, process.stdout)
    }
}
