import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { ProjectCheckDocumentEntity } from "./persistence/entities/project-check-document.entity"
import { ProjectErrorCode } from "./errors/project.error"
import {
    CHECK_DOCUMENT_SETS,
    ProjectCatalogSeedSet,
    ProjectCheckDocumentService,
    ProjectKitSeedSet,
    ProjectProbesSeedSet,
} from "./project-check-document.service"

const NOW = new Date("2026-11-17T03:00:00.000Z")

const build = async () => {
    const em = mockEntityManager({
        findOne: [ProjectCheckDocumentEntity, null],
        save: [ProjectCheckDocumentEntity, new ProjectCheckDocumentEntity()],
        find: [
            ProjectCheckDocumentEntity,
            [Object.assign(new ProjectCheckDocumentEntity(), { documentKey: "catalog" })],
        ],
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectCheckDocumentService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(ProjectCheckDocumentService), em }
}

describe("ProjectCheckDocumentService", () => {
    it("plans, upserts and lists check documents", async () => {
        const { service, em } = await build()

        await expect(service.planDocument(CHECK_DOCUMENT_SETS.catalog, "catalog", { text: "x" })).resolves.toBe(
            "created",
        )
        await service.upsertDocument(CHECK_DOCUMENT_SETS.catalog, "catalog", { text: "x" })
        await expect(service.keysOf(CHECK_DOCUMENT_SETS.catalog)).resolves.toEqual(["catalog"])
        expect(em.save).toHaveBeenCalledTimes(1)
    })
})

describe("ProjectCheckDocumentService against stored rows", () => {
    const buildWith = async (held: ProjectCheckDocumentEntity | null) => {
        const em = mockEntityManager({
            findOne: [ProjectCheckDocumentEntity, held],
            save: [ProjectCheckDocumentEntity, new ProjectCheckDocumentEntity()],
            find: [ProjectCheckDocumentEntity, []],
        })
        const moduleRef = await Test.createTestingModule({
            providers: [
                ProjectCheckDocumentService,
                { provide: CAREER_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: new FakeClock(NOW) },
            ],
        }).compile()
        return { service: moduleRef.get(ProjectCheckDocumentService), em }
    }

    it("plans unchanged for an equal body and updated for another one", async () => {
        const held = Object.assign(new ProjectCheckDocumentEntity(), { body: { text: "x" } })
        const { service } = await buildWith(held)

        await expect(service.planDocument(CHECK_DOCUMENT_SETS.catalog, "catalog", { text: "x" })).resolves.toBe(
            "unchanged",
        )
        await expect(service.planDocument(CHECK_DOCUMENT_SETS.catalog, "catalog", { text: "y" })).resolves.toBe(
            "updated",
        )
    })

    it("plans unchanged for a body whose keys the jsonb column gives back in its own order", async () => {
        const body = { id: "health", data: { path: "/", expect: [1, 2] }, text: "id: health" }
        const held = Object.assign(new ProjectCheckDocumentEntity(), {
            body: { id: "health", data: { expect: [1, 2], path: "/" }, text: "id: health" },
        })
        const { service } = await buildWith(held)

        await expect(service.planDocument(CHECK_DOCUMENT_SETS.probes, "health", body)).resolves.toBe("unchanged")
        await expect(
            service.planDocument(CHECK_DOCUMENT_SETS.probes, "health", { ...body, data: { path: "/", expect: [2, 1] } }),
        ).resolves.toBe("updated")
    })

    it("upserts onto the held row with the new body and the clock's time", async () => {
        const held = Object.assign(new ProjectCheckDocumentEntity(), { id: "row-1", body: { text: "x" } })
        const { service, em } = await buildWith(held)

        await service.upsertDocument(CHECK_DOCUMENT_SETS.probes, "health", { text: "y" })

        expect(em.save).toHaveBeenCalledWith(
            ProjectCheckDocumentEntity,
            expect.objectContaining({
                id: "row-1",
                documentSet: CHECK_DOCUMENT_SETS.probes,
                documentKey: "health",
                body: { text: "y" },
                importedAt: NOW,
            }),
        )
    })

    it("reads the catalog and probe sets only", async () => {
        const { service, em } = await buildWith(null)

        await expect(service.readCatalogAndProbes()).resolves.toEqual([])
        const options = jest.mocked(em.find).mock.calls[0]?.[1]
        expect(JSON.stringify(options)).toContain(CHECK_DOCUMENT_SETS.catalog)
        expect(JSON.stringify(options)).toContain(CHECK_DOCUMENT_SETS.probes)
        expect(JSON.stringify(options)).not.toContain(CHECK_DOCUMENT_SETS.kit)
    })
})

const SHA = "a".repeat(64)
const CATALOG = { data: {}, text: "catalog: 1" }
const PROBE = { id: "health", data: {}, text: "id: health" }
const KIT = { path: ".starci/run.sh", text: "echo", sha256: SHA }

const setsOf = async (outcome: "created" | "updated" | "unchanged", keys: ReadonlyArray<string> = []) => {
    const documents = mock<ProjectCheckDocumentService>({
        planDocument: jest.fn().mockResolvedValue(outcome),
        upsertDocument: jest.fn().mockResolvedValue(undefined),
        keysOf: jest.fn().mockResolvedValue(keys),
    })
    const catalogRef = await Test.createTestingModule({
        providers: [ProjectCatalogSeedSet, { provide: ProjectCheckDocumentService, useValue: documents }],
    }).compile()
    const probesRef = await Test.createTestingModule({
        providers: [ProjectProbesSeedSet, { provide: ProjectCheckDocumentService, useValue: documents }],
    }).compile()
    const kitRef = await Test.createTestingModule({
        providers: [ProjectKitSeedSet, { provide: ProjectCheckDocumentService, useValue: documents }],
    }).compile()
    return {
        catalog: catalogRef.get(ProjectCatalogSeedSet),
        probes: probesRef.get(ProjectProbesSeedSet),
        kit: kitRef.get(ProjectKitSeedSet),
        documents,
    }
}

const refusal = (detail: string) => ({ code: ProjectErrorCode.ChecksUnavailable, params: { detail } })

describe("check-set seed sets applying records", () => {
    it("names the set each one stores", async () => {
        const { catalog, probes, kit } = await setsOf("created")

        expect([catalog.set, probes.set, kit.set]).toEqual([CHECK_DOCUMENT_SETS.catalog, CHECK_DOCUMENT_SETS.probes, CHECK_DOCUMENT_SETS.kit])
    })

    it("applies a new valid record by upserting it under its set and key", async () => {
        const { catalog, probes, kit, documents } = await setsOf("created")

        await expect(catalog.apply("catalog", CATALOG)).resolves.toBe("created")
        await expect(probes.apply("health", PROBE)).resolves.toBe("created")
        await expect(kit.apply(".starci/run.sh", KIT)).resolves.toBe("created")

        expect(documents.upsertDocument.mock.calls).toEqual([
            [CHECK_DOCUMENT_SETS.catalog, "catalog", CATALOG],
            [CHECK_DOCUMENT_SETS.probes, "health", PROBE],
            [CHECK_DOCUMENT_SETS.kit, ".starci/run.sh", KIT],
        ])
    })

    it("writes nothing for an unchanged record", async () => {
        const { probes, documents } = await setsOf("unchanged")

        await expect(probes.apply("health", PROBE)).resolves.toBe("unchanged")
        expect(documents.upsertDocument).not.toHaveBeenCalled()
    })

    it("lists the keys of its set and answers a held key as its own identity", async () => {
        const { probes, documents } = await setsOf("created", ["health"])

        await expect(probes.keys()).resolves.toEqual(["health"])
        await expect(probes.identityOf("health")).resolves.toBe("health")
        await expect(probes.identityOf("missing")).resolves.toBeNull()
        expect(documents.keysOf).toHaveBeenCalledWith(CHECK_DOCUMENT_SETS.probes)
    })
})

describe("check-set seed sets refusing records", () => {
    it("refuses a catalog under another key or without its data and text", async () => {
        const { catalog, documents } = await setsOf("created")

        await expect(catalog.apply("other", CATALOG)).rejects.toMatchObject(refusal("PROJECT_CATALOG_KEY"))
        await expect(catalog.apply("catalog", { data: {}, text: "" })).rejects.toMatchObject(
            refusal("PROJECT_CATALOG_INVALID"),
        )
        await expect(catalog.apply("catalog", "text")).rejects.toMatchObject(refusal("PROJECT_CATALOG_INVALID"))
        expect(documents.planDocument).not.toHaveBeenCalled()
    })

    it("refuses a probe without an id or under a key that is not its id", async () => {
        const { probes } = await setsOf("created")

        await expect(probes.apply("health", { ...PROBE, id: "" })).rejects.toMatchObject(refusal("PROJECT_PROBE_INVALID"))
        await expect(probes.apply("other", PROBE)).rejects.toMatchObject(refusal("PROJECT_PROBE_KEY_MISMATCH"))
    })

    it("refuses a kit file with a short digest or under a key that is not its path", async () => {
        const { kit } = await setsOf("created")

        await expect(kit.apply(".starci/run.sh", { ...KIT, sha256: "abc" })).rejects.toMatchObject(
            refusal("PROJECT_KIT_INVALID"),
        )
        await expect(kit.apply(".starci/run.sh", { ...KIT, text: 1 })).rejects.toMatchObject(refusal("PROJECT_KIT_INVALID"))
        await expect(kit.apply("other", KIT)).rejects.toMatchObject(refusal("PROJECT_KIT_KEY_MISMATCH"))
    })
})
