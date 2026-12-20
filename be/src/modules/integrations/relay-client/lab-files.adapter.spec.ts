import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import { RelayClientError, RelayClientErrorCode } from "./errors/relay-client.error"
import {
    deviceKeyPathOf,
    hasPath,
    hasRepository,
    isEmptyFolder,
    makeGradeFolder,
    readChaosOn,
    readDeviceKey,
    readTreeFile,
    readTreeText,
    removeTree,
    removeTreeFile,
    writeChaosOn,
    writeDeviceKey,
    writeHiddenFiles,
} from "./lab-files.adapter"

const ADAPTER: unique symbol = Symbol("relay-client.lab-files-adapter")
const adapter = {
    deviceKeyPathOf,
    hasPath,
    hasRepository,
    isEmptyFolder,
    makeGradeFolder,
    readChaosOn,
    readDeviceKey,
    readTreeFile,
    readTreeText,
    removeTree,
    removeTreeFile,
    writeChaosOn,
    writeDeviceKey,
    writeHiddenFiles,
}

const build = async (): Promise<typeof adapter> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: ADAPTER, useFactory: () => adapter }],
    }).compile()
    return moduleRef.get<typeof adapter>(ADAPTER)
}

/** Stand-in text for the device key; the adapter stores the text as given, so it need not be a real key. */
const DEVICE_KEY_TEXT = "device key text of the spec\n"

/** A fresh temp folder per test, removed after it; read it with the getter this answers. */
const useTempRoot = (): (() => string) => {
    const state = { root: "" }
    beforeEach(() => {
        state.root = mkdtempSync(join(tmpdir(), "starci-lab-files-"))
    })
    afterEach(() => {
        rmSync(state.root, { recursive: true, force: true })
    })
    return () => state.root
}

describe("lab files: device key and tree reads", () => {
    const root = useTempRoot()

    it("keeps the device key beside the config, private to the user, and reads it back", async () => {
        const files = await build()
        const env = { STARCI_NEXT_HOME: join(root(), "settings") }

        expect(files.deviceKeyPathOf(env)).toBe(join(root(), "settings", "device-key.pem"))
        expect(files.readDeviceKey(env)).toBeNull()
        files.writeDeviceKey(env, DEVICE_KEY_TEXT)

        expect(files.readDeviceKey(env)).toBe(DEVICE_KEY_TEXT)
        if (process.platform !== "win32") expect(statSync(files.deviceKeyPathOf(env)).mode & 0o777).toBe(0o600)
    })

    it("reads a file under the folder, and nothing for a missing file, a folder or a path that leaves it", async () => {
        const files = await build()
        writeFileSync(join(root(), "a.txt"), "alpha", "utf8")
        mkdirSync(join(root(), "sub"))

        expect(files.readTreeFile(root(), "a.txt")?.toString("utf8")).toBe("alpha")
        expect(files.readTreeText(root(), "a.txt")).toBe("alpha")
        expect(files.readTreeText(root(), "missing.txt")).toBeNull()
        expect(files.readTreeFile(root(), "sub")).toBeNull()
        expect(files.readTreeFile(root(), "../outside.txt")).toBeNull()
    })

    it("removes a file under the folder and never one outside it", async () => {
        const files = await build()
        const inside = join(root(), "lab")
        mkdirSync(inside)
        writeFileSync(join(inside, "a.txt"), "a", "utf8")
        writeFileSync(join(root(), "outside.txt"), "o", "utf8")

        files.removeTreeFile(inside, "a.txt")
        files.removeTreeFile(inside, "../outside.txt")
        files.removeTreeFile(inside, "missing.txt")

        expect(existsSync(join(inside, "a.txt"))).toBe(false)
        expect(existsSync(join(root(), "outside.txt"))).toBe(true)
    })

})

describe("lab files: hidden files and folders", () => {
    const root = useTempRoot()

    it("writes the hidden files with their parents, and refuses one that would leave the folder", async () => {
        const files = await build()
        const content = Buffer.from("hidden test", "utf8").toString("base64")

        expect(files.writeHiddenFiles(root(), [{ path: "grader/deep/test.txt", sha256: "", content }])).toEqual([
            "grader/deep/test.txt",
        ])
        expect(readFileSync(join(root(), "grader", "deep", "test.txt"), "utf8")).toBe("hidden test")

        const write = (): ReadonlyArray<string> =>
            files.writeHiddenFiles(root(), [{ path: "../escape.txt", sha256: "", content }])
        const written = Promise.resolve().then(write)
        await expect(written).rejects.toBeInstanceOf(RelayClientError)
        await expect(written).rejects.toMatchObject({
            code: RelayClientErrorCode.UnsafePath,
            params: { path: "../escape.txt" },
        })
        expect(existsSync(join(root(), "..", "escape.txt"))).toBe(false)
    })

    it("tells a repository, a path and an empty folder apart", async () => {
        const files = await build()

        expect(files.hasRepository(root())).toBe(false)
        expect(files.isEmptyFolder(root())).toBe(true)
        expect(files.isEmptyFolder(join(root(), "missing"))).toBe(false)
        mkdirSync(join(root(), ".git"))

        expect(files.hasRepository(root())).toBe(true)
        expect(files.hasPath(join(root(), ".git"))).toBe(true)
        expect(files.hasPath(join(root(), "missing"))).toBe(false)
        expect(files.isEmptyFolder(root())).toBe(false)
    })

})

describe("lab files: chaos state and grade folders", () => {
    const root = useTempRoot()

    it("writes the chaos switches inside .git and reads none when the record is missing or broken", async () => {
        const files = await build()
        mkdirSync(join(root(), ".git"))

        expect(files.readChaosOn(root())).toEqual([])
        files.writeChaosOn(root(), ["STOCK_OUT", "SLOW_PAY"])
        expect(files.readChaosOn(root())).toEqual(["STOCK_OUT", "SLOW_PAY"])

        writeFileSync(join(root(), ".git", "starci-chaos.json"), '["ok", 3, null]', "utf8")
        expect(files.readChaosOn(root())).toEqual(["ok"])
        writeFileSync(join(root(), ".git", "starci-chaos.json"), '{"ok": true}', "utf8")
        expect(files.readChaosOn(root())).toEqual([])
        writeFileSync(join(root(), ".git", "starci-chaos.json"), "not json", "utf8")
        expect(files.readChaosOn(root())).toEqual([])
    })

    it("makes a private grade folder and removes it with everything under it", async () => {
        const files = await build()

        const folder = files.makeGradeFolder()
        writeFileSync(join(folder, "report.xml"), "<xml/>", "utf8")
        expect(folder.startsWith(join(tmpdir(), "starci-grade-"))).toBe(true)

        files.removeTree(folder)
        files.removeTree(folder)
        expect(existsSync(folder)).toBe(false)
    })
})
