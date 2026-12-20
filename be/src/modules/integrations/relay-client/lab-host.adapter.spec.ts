import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import { nodeLabHost } from "./lab-host.adapter"
import type { LabHost } from "./lab.contracts"

const HOST: unique symbol = Symbol("relay-client.lab-host-adapter")

const build = async (): Promise<LabHost> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: HOST, useFactory: nodeLabHost }],
    }).compile()
    return moduleRef.get<LabHost>(HOST)
}

describe("nodeLabHost", () => {
    let root: string

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), "starci-lab-host-"))
    })

    afterEach(() => {
        rmSync(root, { recursive: true, force: true })
    })

    it("answers this machine's home, Node version and free memory", async () => {
        const host = await build()

        expect(host.home()).toBe(homedir())
        expect(host.nodeVersion()).toBe(process.version)
        expect(host.freeMemBytes()).toBeGreaterThan(0)
    })

    it("calls back with the watched path, with forward slashes, when a watched file changes", async () => {
        const host = await build()
        mkdirSync(join(root, "src"))
        writeFileSync(join(root, "src", "learner.ts"), "v1", "utf8")
        writeFileSync(join(root, "src", "other.ts"), "v1", "utf8")
        const seen: Array<string> = []

        const changed = new Promise<string>((resolve) => {
            const watcher = host.watch(root, ["src/learner.ts"], (path) => {
                seen.push(path)
                watcher.close()
                resolve(path)
            })
            writeFileSync(join(root, "src", "learner.ts"), "v2", "utf8")
        })

        await expect(changed).resolves.toBe("src/learner.ts")
        expect(seen.every((path) => path === "src/learner.ts")).toBe(true)
    })

    it("watches nothing in a folder that does not exist, and closes without complaint", async () => {
        const host = await build()
        const onChange = jest.fn<undefined, [string]>()

        const watcher = host.watch(root, ["missing/file.ts"], onChange)

        expect(() => watcher.close()).not.toThrow()
        expect(onChange).not.toHaveBeenCalled()
    })
})
