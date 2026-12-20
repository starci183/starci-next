import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { homedir, platform, tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import type { ConfigEnv } from "./relay-client.config"
import { nodeServiceHost } from "./service-host.adapter"
import type { ServiceHost } from "./service.policy"

const FACTORY: unique symbol = Symbol("relay-client.service-host-adapter")

const build = async (env: ConfigEnv, shell: (command: string) => Promise<number>): Promise<ServiceHost> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: FACTORY, useValue: nodeServiceHost }],
    }).compile()
    return moduleRef.get<typeof nodeServiceHost>(FACTORY)(env, shell)
}

describe("nodeServiceHost", () => {
    let root: string

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), "starci-service-host-"))
    })

    afterEach(() => {
        rmSync(root, { recursive: true, force: true })
    })

    it("describes this machine and keeps only the settings this shell set", async () => {
        const host = await build({ STARCI_NEXT_URL: "https://app.test", APPDATA: "C:/Users/hv/AppData" }, () =>
            Promise.resolve(0),
        )

        expect(host.platform).toBe(platform())
        expect(host.home).toBe(homedir())
        expect(host.appData).toBe("C:/Users/hv/AppData")
        expect(host.nodePath).toBe(process.execPath)
        expect(host.env).toEqual({ STARCI_NEXT_URL: "https://app.test" })
        expect(host.uid).toBe(typeof process.getuid === "function" ? process.getuid() : undefined)
    })

    it("writes a file with its folder, tells it exists and removes it, twice without complaint", async () => {
        const host = await build({ STARCI_NEXT_HOME: root }, () => Promise.resolve(0))
        const path = join(root, "autostart", "starci-relay.desktop")

        host.write(path, "[Desktop Entry]\n")
        expect(readFileSync(path, "utf8")).toBe("[Desktop Entry]\n")
        expect(host.exists(path)).toBe(true)
        expect(host.env).toEqual({ STARCI_NEXT_HOME: root })

        host.remove(path)
        host.remove(path)
        expect(existsSync(path)).toBe(false)
        expect(host.exists(path)).toBe(false)
    })

    it("runs shell commands through the shell it was given", async () => {
        const commands: Array<string> = []
        const host = await build({}, (command) => {
            commands.push(command)
            return Promise.resolve(3)
        })

        await expect(host.shell("systemctl --user daemon-reload")).resolves.toBe(3)
        expect(commands).toEqual(["systemctl --user daemon-reload"])
    })
})
