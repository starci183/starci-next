import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { fixtureCheckSet } from "@tests/fixtures/builders/check-set.builder"
import { PROJECT_LEARNER } from "@tests/fixtures/builders/project.builder"
import { ProjectCheckDocumentEntity } from "./persistence/entities/project-check-document.entity"
import { ProjectCheckDocumentService } from "./project-check-document.service"
import { ProjectCheckSetService } from "./project-check-set.service"
import { PROJECT_ENTITLEMENT, type ProjectEntitlementPort } from "./project-entitlement.port"
import { ProjectStarterKitService } from "./project-starter-kit.service"

const FILE = { path: "starci/project.yaml", text: "project: x\n", sha256: "a".repeat(64) }

const build = async (bodies: ReadonlyArray<Record<string, unknown>>, premium = true) => {
    const documents = mock<ProjectCheckDocumentService>()
    documents.readKit.mockResolvedValue(
        bodies.map((body) => Object.assign(new ProjectCheckDocumentEntity(), { documentKey: "k", body })),
    )
    const checks = mock<ProjectCheckSetService>()
    checks.current.mockResolvedValue(fixtureCheckSet())
    const entitlement = mock<ProjectEntitlementPort>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(premium)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectStarterKitService,
            { provide: PROJECT_ENTITLEMENT, useValue: entitlement },
            { provide: ProjectCheckDocumentService, useValue: documents },
            { provide: ProjectCheckSetService, useValue: checks },
        ],
    }).compile()
    return { service: moduleRef.get(ProjectStarterKitService), documents }
}

describe("ProjectStarterKitService read", () => {
    it("answers the stored files with their sha256 and the milestones, the first of the app kind as the default", async () => {
        const { service } = await build([{ ...FILE, note: "never handed out" }])

        const kit = await service.read(PROJECT_LEARNER)

        const set = fixtureCheckSet()
        expect(kit.files).toEqual([FILE])
        expect(kit.milestones).toEqual(set.milestones.map(({ id, concepts }) => ({ id, concepts })))
        expect(kit.defaultMilestone).toBe(set.kinds.app[0])
    })

    it("refuses a learner without Premium before it reads the kit", async () => {
        const { service, documents } = await build([FILE], false)

        await expect(service.read(PROJECT_LEARNER)).rejects.toMatchObject({ code: "PROJECT_PREMIUM_REQUIRED" })
        expect(documents.readKit).not.toHaveBeenCalled()
    })

    it.each([
        ["no kit is stored", []],
        ["a stored file is malformed", [{ path: "starci/project.yaml" }]],
    ])("answers PROJECT_CHECKS_UNAVAILABLE when %s", async (_name, bodies) => {
        const { service } = await build(bodies)

        await expect(service.read(PROJECT_LEARNER)).rejects.toMatchObject({ code: "PROJECT_CHECKS_UNAVAILABLE" })
    })
})
