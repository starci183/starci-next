import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import {
    ARCHIVE_NAME,
    bugsFolderOf,
    bugsRootOf,
    collides,
    dropArchive,
    excludeFromGit,
    excludeLines,
    hasFolder,
    lessonRootOf,
    makeFolder,
    place,
    readLast,
    readState,
    readText,
    removeFile,
    removeFolder,
    STATE_FILE,
    wipe,
    writeArchive,
    writeLast,
    writeState,
} from "./lesson-files.adapter"
import type { LessonState } from "./lesson.contracts"

const ADAPTER: unique symbol = Symbol("relay-client.lesson-files-adapter")
const adapter = {
    bugsFolderOf,
    bugsRootOf,
    collides,
    dropArchive,
    excludeFromGit,
    excludeLines,
    hasFolder,
    lessonRootOf,
    makeFolder,
    place,
    readLast,
    readState,
    readText,
    removeFile,
    removeFolder,
    wipe,
    writeArchive,
    writeLast,
    writeState,
}

const build = async (): Promise<typeof adapter> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: ADAPTER, useFactory: () => adapter }],
    }).compile()
    return moduleRef.get<typeof adapter>(ADAPTER)
}

const STATE: LessonState = {
    lessonId: "oversell",
    commit: "d".repeat(40),
    sha256: "c".repeat(64),
    dir: "app",
    compose: "compose",
    project: "starci-shop-oversell",
}

/** A fresh temp folder per test, removed after it; read it with the getter this answers. */
const useTempRoot = (): (() => string) => {
    const state = { root: "" }
    beforeEach(() => {
        state.root = mkdtempSync(join(tmpdir(), "starci-lesson-files-"))
    })
    afterEach(() => {
        rmSync(state.root, { recursive: true, force: true })
    })
    return () => state.root
}

describe("lesson files: archive, git and folders", () => {
    const root = useTempRoot()

    it("writes the tarball under its relative name and drops it once unpacked", async () => {
        const files = await build()

        files.writeArchive(root(), Buffer.from("tgz", "utf8"))
        expect(readFileSync(join(root(), ARCHIVE_NAME), "utf8")).toBe("tgz")

        files.dropArchive(root())
        files.dropArchive(root())
        expect(existsSync(join(root(), ARCHIVE_NAME))).toBe(false)
    })

    it("keeps the lesson marker and the last-run notes out of git through the private exclude file", async () => {
        const files = await build()
        mkdirSync(join(root(), ".git", "info"), { recursive: true })

        files.excludeFromGit(root())
        files.excludeLines(root(), ["extra/"])

        expect(readFileSync(join(root(), ".git", "info", "exclude"), "utf8")).toBe(
            `${STATE_FILE}\n.starci-last/\nextra/\n`,
        )
    })

    it("makes and removes folders, and tells a folder from a file", async () => {
        const files = await build()
        const folder = join(root(), "a", "b")

        files.makeFolder(folder)
        writeFileSync(join(root(), "file.txt"), "x", "utf8")
        expect(files.hasFolder(folder)).toBe(true)
        expect(files.hasFolder(join(root(), "file.txt"))).toBe(false)
        expect(files.hasFolder(join(root(), "missing"))).toBe(false)

        files.removeFolder(join(root(), "a"))
        expect(existsSync(join(root(), "a"))).toBe(false)
    })

})

describe("lesson files: lesson state", () => {
    const root = useTempRoot()

    it("reads back the state it wrote, keeps the bug pack mark and refuses a state with a missing field", async () => {
        const files = await build()

        expect(files.readState(root())).toBeNull()
        files.writeState(root(), { ...STATE, pack: "bugs" })
        expect(files.readState(root())).toEqual({ ...STATE, pack: "bugs" })

        writeFileSync(join(root(), STATE_FILE), JSON.stringify({ ...STATE, pack: "other" }), "utf8")
        expect(files.readState(root())).toEqual(STATE)
        writeFileSync(join(root(), STATE_FILE), JSON.stringify({ ...STATE, project: 3 }), "utf8")
        expect(files.readState(root())).toBeNull()
        writeFileSync(join(root(), STATE_FILE), "[]", "utf8")
        expect(files.readState(root())).toBeNull()
    })

    it("finds the lesson folder and the bug pack folder apart, here or one folder down", async () => {
        const files = await build()
        const lesson = join(root(), "oversell")
        const bugs = join(root(), files.bugsFolderOf("oversell"))
        mkdirSync(lesson)
        mkdirSync(bugs)

        expect(files.lessonRootOf(root(), "oversell")).toBeNull()
        expect(files.bugsRootOf(root(), "oversell")).toBeNull()

        files.writeState(lesson, STATE)
        files.writeState(bugs, { ...STATE, pack: "bugs" })
        expect(bugs).toBe(join(root(), "oversell-bugs"))
        expect(files.lessonRootOf(root(), "oversell")).toBe(lesson)
        expect(files.bugsRootOf(root(), "oversell")).toBe(bugs)
        expect(files.lessonRootOf(bugs, "oversell")).toBeNull()
        expect(files.bugsRootOf(bugs, "oversell")).toBe(bugs)
        expect(files.lessonRootOf(lesson, "oversell")).toBe(lesson)
        expect(files.lessonRootOf(root(), "other")).toBeNull()
    })

    it("reads a text file and removes a stale one", async () => {
        const files = await build()
        const path = join(root(), "report.xml")

        expect(files.readText(path)).toBeNull()
        writeFileSync(path, "<xml/>", "utf8")
        expect(files.readText(path)).toBe("<xml/>")

        files.removeFile(path)
        files.removeFile(path)
        expect(files.readText(path)).toBeNull()
    })

})

describe("lesson files: last runs", () => {
    const root = useTempRoot()

    it("saves the last run of a scenario and reads it back, keeping only well-formed parts", async () => {
        const files = await build()
        const last = {
            scenarioId: "s1",
            passed: false,
            guardsOff: ["lock"],
            invariantIds: ["stock-never-negative"],
            failing: [{ name: "t1", message: "expected 0" }],
        }

        expect(files.readLast(root(), "s1")).toBeNull()
        files.writeLast(root(), last)
        expect(files.readLast(root(), "s1")).toEqual(last)

        const path = join(root(), ".starci-last", "s2.json")
        writeFileSync(path, JSON.stringify({ passed: true, guardsOff: "x", failing: [{ name: 1 }, "bad"] }), "utf8")
        expect(files.readLast(root(), "s2")).toEqual({
            scenarioId: "s2",
            passed: true,
            guardsOff: [],
            invariantIds: [],
            failing: [{ name: "", message: "" }],
        })
        writeFileSync(path, JSON.stringify({ passed: "yes" }), "utf8")
        expect(files.readLast(root(), "s2")).toBeNull()
    })

})

describe("lesson files: hidden files", () => {
    const root = useTempRoot()

    it("places hidden files, tells a collision, and wipes them with the folders it made", async () => {
        const files = await build()
        mkdirSync(join(root(), "lib"))
        writeFileSync(join(root(), "lib", "own.txt"), "own", "utf8")
        const hidden = [
            { path: "lib/own.txt", contentBase64: Buffer.from("x").toString("base64") },
            { path: "grader/deep/hidden.test.txt", contentBase64: Buffer.from("hidden").toString("base64") },
        ]

        expect(files.collides(root(), hidden)).toBe(true)
        const [, second] = hidden
        if (second === undefined) return
        expect(files.collides(root(), [second])).toBe(false)

        const placed = files.place(root(), [second])
        expect(placed).toEqual([
            {
                path: join(root(), "grader", "deep", "hidden.test.txt"),
                madeFolders: [join(root(), "grader"), join(root(), "grader", "deep")],
            },
        ])
        expect(readFileSync(join(root(), "grader", "deep", "hidden.test.txt"), "utf8")).toBe("hidden")

        files.wipe(placed)
        expect(existsSync(join(root(), "grader"))).toBe(false)
        expect(readFileSync(join(root(), "lib", "own.txt"), "utf8")).toBe("own")
    })

    it("still removes the folders it made when the file is already gone, and leaves a folder that is not empty", async () => {
        const files = await build()
        const placed = files.place(root(), [
            { path: "grader/a.txt", contentBase64: Buffer.from("a").toString("base64") },
        ])
        rmSync(join(root(), "grader", "a.txt"))
        writeFileSync(join(root(), "keep.txt"), "k", "utf8")

        files.wipe(placed)
        expect(existsSync(join(root(), "grader"))).toBe(false)

        const again = files.place(root(), [
            { path: "grader/b.txt", contentBase64: Buffer.from("b").toString("base64") },
        ])
        writeFileSync(join(root(), "grader", "learner.txt"), "l", "utf8")
        files.wipe(again)
        expect(existsSync(join(root(), "grader", "b.txt"))).toBe(false)
        expect(existsSync(join(root(), "grader", "learner.txt"))).toBe(true)
    })
})
