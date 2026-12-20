import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { Test } from "@nestjs/testing"
import { expandPattern, filesOf, isNonEmpty, isPathSpec, valueAt } from "./check-flow-local-path.policy"

const PATH_POLICY: unique symbol = Symbol("check-flow-local.path")

/** The policy under test, resolved through a testing module as the unit spec standard asks. */
interface PathPolicy {
    readonly expandPattern: typeof expandPattern
    readonly filesOf: typeof filesOf
    readonly isPathSpec: typeof isPathSpec
    readonly valueAt: typeof valueAt
    readonly isNonEmpty: typeof isNonEmpty
}

const policy = async (): Promise<PathPolicy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            {
                provide: PATH_POLICY,
                useFactory: (): PathPolicy => ({ expandPattern, filesOf, isPathSpec, valueAt, isNonEmpty }),
            },
        ],
    }).compile()
    return moduleRef.get<PathPolicy>(PATH_POLICY)
}

describe("check-flow-local path expansion", () => {
    let root: string
    let project: string
    let home: string

    const write = (base: string, path: string): string => {
        const file = join(base, path)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, "x")
        return file
    }

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), "starci-path-"))
        project = join(root, "project")
        home = join(root, "home")
        mkdirSync(project)
        mkdirSync(home)
    })

    afterEach(() => {
        rmSync(root, { recursive: true, force: true })
    })

    it("expands a project path, a home path and a wildcard segment into the files that exist", async () => {
        const paths = await policy()
        const readme = write(project, "CLAUDE.md")
        const settings = write(home, ".claude/settings.json")
        const review = write(project, ".claude/skills/review/SKILL.md")
        const ship = write(project, ".claude/skills/ship.v2/SKILL.md")
        write(project, ".claude/skills/empty/notes.md")
        write(project, ".claude/skills/loose.md")

        expect(paths.expandPattern("CLAUDE.md", project, home)).toEqual([readme])
        expect(paths.expandPattern("~/.claude/settings.json", project, home)).toEqual([settings])
        expect([...paths.expandPattern(".claude/skills/*/SKILL.md", project, home)].sort()).toEqual(
            [review, ship].sort(),
        )
        expect(paths.expandPattern(".claude/skills/ship.*/SKILL.md", project, home)).toEqual([ship])
    })

    it("finds nothing for a missing file, a folder, or a wildcard under a missing folder", async () => {
        const paths = await policy()
        mkdirSync(join(project, "docs"))

        expect(paths.expandPattern("missing.md", project, home)).toEqual([])
        expect(paths.expandPattern("docs", project, home)).toEqual([])
        expect(paths.expandPattern("nowhere/*/x.md", project, home)).toEqual([])
    })

    it("collects the files of one pattern or a list, skipping entries that are not text", async () => {
        const paths = await policy()
        const agents = write(project, "AGENTS.md")
        const claude = write(project, "CLAUDE.md")

        expect(paths.filesOf("AGENTS.md", project, home)).toEqual([agents])
        expect(paths.filesOf(["AGENTS.md", 7, "CLAUDE.md", "gone.md"], project, home)).toEqual([agents, claude])
    })
})

describe("check-flow-local value predicates", () => {
    it("accepts a non-empty text or a non-empty list of non-empty texts as a path", async () => {
        const paths = await policy()

        expect([
            paths.isPathSpec("a.md"),
            paths.isPathSpec(["a.md", "b.md"]),
            paths.isPathSpec(""),
            paths.isPathSpec([]),
            paths.isPathSpec(["a.md", ""]),
            paths.isPathSpec(["a.md", 1]),
            paths.isPathSpec(3),
        ]).toEqual([true, true, false, false, false, false, false])
    })

    it("reads the value at a dotted key path, undefined past a leaf", async () => {
        const paths = await policy()
        const data = { permissions: { deny: ["Bash(rm:*)"] }, model: "opus" }

        expect(paths.valueAt(data, "permissions.deny")).toEqual(["Bash(rm:*)"])
        expect(paths.valueAt(data, "model.name")).toBeUndefined()
        expect(paths.valueAt(data, "missing")).toBeUndefined()
    })

    it("counts lists, maps and texts as filled only when they hold something", async () => {
        const paths = await policy()

        expect([
            paths.isNonEmpty([1]),
            paths.isNonEmpty([]),
            paths.isNonEmpty({ a: 1 }),
            paths.isNonEmpty({}),
            paths.isNonEmpty("x"),
            paths.isNonEmpty("  "),
            paths.isNonEmpty(0),
            paths.isNonEmpty(false),
            paths.isNonEmpty(null),
            paths.isNonEmpty(undefined),
        ]).toEqual([true, false, true, false, true, false, true, true, false, false])
    })
})
