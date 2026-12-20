import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { HarnessReadService } from "@modules/domain/harness"
import { McpHarnessStoreAdapter } from "./mcp-harness-store.adapter"

/** A guide or doc page as the harness read service answers it. */
type HarnessPageView = Awaited<ReturnType<HarnessReadService["pages"]>>[number]

const GUIDE: HarnessPageView = {
    kind: "guide",
    tool: "claude",
    slug: "hooks",
    title: "Hooks",
    summary: "Run code around tool calls",
    sections: [
        { id: "s1", order: 1, title: "Install", body: "Add the hook.", run: ["npm i", "npm test"] },
        { id: "s2", order: 2, title: "Read", body: "Nothing to run.", run: [] },
    ],
}

const DOC: HarnessPageView = { kind: "doc", tool: null, slug: "overview", title: "Overview", summary: "", sections: [] }

const build = async (pages: jest.Mock) => {
    const harness = mock<HarnessReadService>({ pages })
    const moduleRef = await Test.createTestingModule({
        providers: [McpHarnessStoreAdapter, { provide: HarnessReadService, useValue: harness }],
    }).compile()
    return moduleRef.get(McpHarnessStoreAdapter)
}

describe("McpHarnessStoreAdapter", () => {
    it("turns every guide and doc of both locales into a markdown file at its harness path", async () => {
        const pages = jest.fn().mockImplementation((locale: string) => Promise.resolve(locale === "vi" ? [GUIDE, DOC] : [GUIDE]))
        const adapter = await build(pages)

        const files = await adapter.files()

        expect(pages.mock.calls).toEqual([["vi"], ["en"]])
        expect(files.map((file) => file.path)).toEqual([
            "harness/guides/claude/hooks/vi.md",
            "harness/docs/overview/vi.md",
            "harness/guides/claude/hooks/en.md",
        ])
        expect(files[0]?.text).toBe(
            [
                "# Hooks",
                "Run code around tool calls",
                "## Install\n\nAdd the hook.\n\n```sh\nnpm i\nnpm test\n```",
                "## Read\n\nNothing to run.",
            ].join("\n\n"),
        )
    })

    it("drops an empty summary and writes a doc as its title alone", async () => {
        const adapter = await build(jest.fn().mockResolvedValue([DOC]))

        const files = await adapter.files()

        expect(files).toEqual([
            { path: "harness/docs/overview/vi.md", text: "# Overview" },
            { path: "harness/docs/overview/en.md", text: "# Overview" },
        ])
    })

    it("files a guide with no tool under an empty tool folder", async () => {
        const adapter = await build(jest.fn().mockResolvedValue([{ ...GUIDE, tool: null, sections: [] }]))

        expect((await adapter.files())[0]?.path).toBe("harness/guides//hooks/vi.md")
    })
})
