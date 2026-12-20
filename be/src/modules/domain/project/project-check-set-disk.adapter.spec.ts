import { createHash } from "node:crypto"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import { builder } from "@starci/jest-preset"
import { PROJECT_OPTIONS } from "./project.decorators"
import type { ProjectOptions } from "./project.options"
import { ProjectCheckSetDiskAdapter } from "./project-check-set-disk.adapter"

const build = async (checksDir: string | undefined): Promise<ProjectCheckSetDiskAdapter> => {
    const options = builder<ProjectOptions>({})(checksDir === undefined ? {} : { checksDir })
    const moduleRef = await Test.createTestingModule({
        providers: [ProjectCheckSetDiskAdapter, { provide: PROJECT_OPTIONS, useValue: options }],
    }).compile()
    return moduleRef.get(ProjectCheckSetDiskAdapter)
}

const versionOf = (catalog: string, probes: Record<string, string>): string =>
    createHash("sha256").update(catalog).update(JSON.stringify(probes)).digest("hex").slice(0, 12)

describe("ProjectCheckSetDiskAdapter", () => {
    let root = ""

    beforeEach(async () => {
        root = await mkdtemp(join(tmpdir(), "starci-checks-"))
    })

    afterEach(async () => {
        await rm(root, { recursive: true, force: true })
    })

    it("answers null when no checkout is named", async () => {
        await expect((await build(undefined)).read()).resolves.toBeNull()
    })

    it("answers null when the checkout holds no catalog", async () => {
        await expect((await build(root)).read()).resolves.toBeNull()
    })

    it("reads the catalog and only the yaml probes, versioned by their digest", async () => {
        const folder = join(root, "raw", "projects")
        await mkdir(join(folder, "probes"), { recursive: true })
        await writeFile(join(folder, "catalog.yaml"), "catalog: 1")
        await writeFile(join(folder, "probes", "health.yaml"), "id: health")
        await writeFile(join(folder, "probes", "README.md"), "not a probe")

        const files = await (await build(root)).read()

        expect(files).toEqual({
            version: versionOf("catalog: 1", { "health.yaml": "id: health" }),
            catalog: "catalog: 1",
            probes: { "health.yaml": "id: health" },
        })
    })

    it("reads a catalog with no probes folder as a set without probes", async () => {
        const folder = join(root, "raw", "projects")
        await mkdir(folder, { recursive: true })
        await writeFile(join(folder, "catalog.yaml"), "catalog: 2")

        await expect((await build(root)).read()).resolves.toEqual({
            version: versionOf("catalog: 2", {}),
            catalog: "catalog: 2",
            probes: {},
        })
    })
})
