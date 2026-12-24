import { Test } from "@nestjs/testing"
import { builder, FakeClock, mockEntityManager } from "@starci/jest-preset"
import { PROJECT_ID, PROJECT_NOW } from "@tests/fixtures/builders/project.builder"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { ProjectEntity } from "./persistence/entities/project.entity"
import type { ProjectOptions } from "./project.options"
import { PROJECT_OPTIONS } from "./project.decorators"
import { ProjectRepositoryService } from "./project-repository.service"

const LEARNER_ID = "00000000-0000-4000-8000-0000000000aa"

const makeProject = (repo: string | null = "starci/shop", repoId: string | null = "42"): ProjectEntity =>
    Object.assign(new ProjectEntity(), {
        projectId: PROJECT_ID,
        learnerId: LEARNER_ID,
        githubRepository: repo,
        githubRepositoryId: repoId,
    })

const build = async (entity: ProjectEntity | null = makeProject(), options: Partial<ProjectOptions> = {}) => {
    const em = mockEntityManager({
        findOne: [ProjectEntity, entity],
        update: [ProjectEntity, { affected: entity === null ? 0 : 1 }],
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectRepositoryService,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(PROJECT_NOW) },
            { provide: PROJECT_OPTIONS, useValue: builder<ProjectOptions>({})(options) },
        ],
    }).compile()
    return { service: moduleRef.get(ProjectRepositoryService), em }
}

describe("ProjectRepositoryService view", () => {
    it("answers the binding of the learner's own project with the default audience", async () => {
        const { service, em } = await build()

        await expect(service.view(LEARNER_ID, PROJECT_ID)).resolves.toEqual({
            projectId: PROJECT_ID,
            repository: "starci/shop",
            repositoryId: "42",
            audience: "starci-next",
        })
        expect(em.findOne).toHaveBeenCalledWith(ProjectEntity, expect.objectContaining({ where: { projectId: PROJECT_ID, learnerId: LEARNER_ID } }))
    })

    it("answers the audience the app names and refuses another learner's project as not found", async () => {
        const named = await build(makeProject(null, null), { ciOidcAudience: "aud-x" })
        const absent = await build(null)

        await expect(named.service.view(LEARNER_ID, PROJECT_ID)).resolves.toMatchObject({
            repository: null,
            audience: "aud-x",
        })
        await expect(absent.service.view(LEARNER_ID, PROJECT_ID)).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" })
    })
})

describe("ProjectRepositoryService set", () => {
    it("binds a pasted github.com address reduced to owner/name", async () => {
        const { service, em } = await build()

        await expect(
            service.set({
                learnerId: LEARNER_ID,
                projectId: PROJECT_ID,
                repository: "https://github.com/starci/shop.git",
            }),
        ).resolves.toMatchObject({ repository: "starci/shop" })
        expect(em.update).toHaveBeenCalledWith(
            ProjectEntity,
            { projectId: PROJECT_ID, learnerId: LEARNER_ID },
            expect.objectContaining({
                repoUrl: "https://github.com/starci/shop",
                githubRepository: "starci/shop",
                updatedAt: PROJECT_NOW,
            }),
        )
    })

    it("refuses a malformed repository before it writes, and another learner's project as not found", async () => {
        const { service, em } = await build()
        const absent = await build(null)

        await expect(
            service.set({ learnerId: LEARNER_ID, projectId: PROJECT_ID, repository: "nope" }),
        ).rejects.toMatchObject({
            code: "PROJECT_REPOSITORY_INVALID",
        })
        expect(em.update).not.toHaveBeenCalled()
        await expect(
            absent.service.set({ learnerId: LEARNER_ID, projectId: PROJECT_ID, repository: "starci/shop" }),
        ).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" })
    })
})
