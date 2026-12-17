import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { ProjectCheckDocumentEntity } from "./persistence/entities/project-check-document.entity"
import { CHECK_DOCUMENT_SETS, ProjectCheckDocumentService } from "./project-check-document.service"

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
