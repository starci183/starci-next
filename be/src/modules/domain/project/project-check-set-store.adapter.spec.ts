import { createHash } from "node:crypto"
import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { ProjectCheckDocumentEntity } from "./persistence/entities/project-check-document.entity"
import { CHECK_DOCUMENT_SETS, ProjectCheckDocumentService } from "./project-check-document.service"
import { ProjectCheckSetDiskAdapter } from "./project-check-set-disk.adapter"
import { ProjectCheckSetStoreAdapter } from "./project-check-set-store.adapter"

const rowOf = (documentSet: string, documentKey: string, body: Record<string, unknown>): ProjectCheckDocumentEntity =>
    Object.assign(new ProjectCheckDocumentEntity(), { documentSet, documentKey, body })

const DISK_FILES = { version: "disk", catalog: "from disk", probes: {} }

const build = async (rows: ReadonlyArray<ProjectCheckDocumentEntity>) => {
    const documents = mock<ProjectCheckDocumentService>({ readCatalogAndProbes: jest.fn().mockResolvedValue(rows) })
    const disk = mock<ProjectCheckSetDiskAdapter>({ read: jest.fn().mockResolvedValue(DISK_FILES) })
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectCheckSetStoreAdapter,
            { provide: ProjectCheckDocumentService, useValue: documents },
            { provide: ProjectCheckSetDiskAdapter, useValue: disk },
        ],
    }).compile()
    return { adapter: moduleRef.get(ProjectCheckSetStoreAdapter), disk }
}

describe("ProjectCheckSetStoreAdapter", () => {
    it("reads the stored catalog and probes, keyed as yaml files and versioned by their digest", async () => {
        const { adapter, disk } = await build([
            rowOf(CHECK_DOCUMENT_SETS.catalog, "catalog", { text: "catalog: 1", data: {} }),
            rowOf(CHECK_DOCUMENT_SETS.probes, "health", { text: "id: health" }),
            rowOf(CHECK_DOCUMENT_SETS.probes, "broken", { text: 7 }),
        ])

        const files = await adapter.read()

        const probes = { "health.yaml": "id: health", "broken.yaml": "" }
        expect(files).toEqual({
            version: createHash("sha256").update("catalog: 1").update(JSON.stringify(probes)).digest("hex").slice(0, 12),
            catalog: "catalog: 1",
            probes,
        })
        expect(disk.read).not.toHaveBeenCalled()
    })

    it("falls back to the checkout on disk when no catalog is stored", async () => {
        const { adapter, disk } = await build([rowOf(CHECK_DOCUMENT_SETS.probes, "health", { text: "id: health" })])

        await expect(adapter.read()).resolves.toBe(DISK_FILES)
        expect(disk.read).toHaveBeenCalledTimes(1)
    })
})
