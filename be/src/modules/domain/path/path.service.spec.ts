import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { PathErrorCode } from "./errors/path.error"
import { PATH_IDS } from "./path.contracts"
import { PathService } from "./path.service"
import { PathChoiceEntity } from "./persistence/entities/path-choice.entity"

const LEARNER = "20000000-0000-4000-8000-000000000002"
const NOW = new Date("2026-11-11T03:00:00.000Z")

interface PathBuildOptions {
    readonly chosen?: PathChoiceEntity
    readonly stored?: PathChoiceEntity
}

const choiceEntity = (activePathId: string, chosenAt: string): PathChoiceEntity =>
    Object.assign(new PathChoiceEntity(), {
        id: "choice-1",
        learnerId: LEARNER,
        activePathId,
        chosenAt: new Date(chosenAt),
        history: [{ pathId: activePathId, chosenAt }],
    })

const build = async (rows: PathBuildOptions = {}) => {
    const em = mockEntityManager({
        findOne: [PathChoiceEntity, rows.chosen ?? null],
        save: [PathChoiceEntity, rows.stored ?? choiceEntity("ai-engineer", "2026-11-11T03:00:00.000Z")],
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            PathService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(PathService), em }
}

describe("PathService catalog", () => {
    it("lists the five paths with no active path for a learner who chose none", async () => {
        const { service } = await build()

        const catalog = await service.catalog(LEARNER, "vi")

        expect(catalog.activePathId).toBeNull()
        expect(catalog.paths.map((path) => path.pathId)).toEqual([...PATH_IDS])
        expect(catalog.paths[0]?.title).not.toBe("Founder")
    })

    it("names the path the learner follows and words the paths in the asked locale", async () => {
        const { service } = await build({ chosen: choiceEntity("devops-sre", NOW.toISOString()) })

        const catalog = await service.catalog(LEARNER, "en")

        expect(catalog.activePathId).toBe("devops-sre")
        expect(catalog.paths[0]?.title).toBe("Founder")
    })
})

describe("PathService active", () => {
    it("answers null for a learner who chose none", async () => {
        const { service } = await build()

        await expect(service.active(LEARNER, "vi")).resolves.toBeNull()
    })

    it("answers the followed path with its next three steps", async () => {
        const { service } = await build({ chosen: choiceEntity("founder", NOW.toISOString()) })

        const active = await service.active(LEARNER, "en")

        expect(active).toMatchObject({ pathId: "founder", title: "Founder" })
        expect(active?.next).toHaveLength(3)
    })

    it("answers null when the stored path left the catalog", async () => {
        const { service } = await build({ chosen: choiceEntity("retired", NOW.toISOString()) })

        await expect(service.active(LEARNER, "vi")).resolves.toBeNull()
    })
})

describe("PathService choose", () => {
    it("stores the path for the learner at the time of the clock and answers what the database holds", async () => {
        const { service, em } = await build({
            stored: choiceEntity("founder", "2026-11-01T00:00:00.000Z"),
        })

        const chosen = await service.choose(LEARNER, "founder")

        expect(em.save).toHaveBeenCalled()
        expect(chosen).toEqual({ activePathId: "founder", chosenAt: "2026-11-01T00:00:00.000Z" })
    })

    it("refuses an id outside the catalog with PATH_NOT_FOUND and stores nothing", async () => {
        const { service, em } = await build()

        await expect(service.choose(LEARNER, "astronaut")).rejects.toMatchObject({ code: PathErrorCode.NotFound })
        expect(em.save).not.toHaveBeenCalled()
    })
})
