import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { CAREER_CONTENT_EVENT_ID } from "@tests/fixtures/builders/career-content.builder"
import { holdContentIn } from "@tests/fixtures/builders/object-storage.builder"
import type { CourseLabPublishedPayload } from "@modules/events/learning"
import { OBJECT_STORAGE_CONTENT, type ObjectStorageContent } from "@modules/integrations/object-storage"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { CareerCourseLabProjection } from "./career-course-lab.projection"
import { CareerCourseLabProjectionEntity } from "./career-course-lab.projection-entity"

const NOW = "2026-12-24T02:00:00.000Z"
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'
const CONTRACT = {
    lab: "shop-giay",
    branch: "c0-naive",
    commit: null,
    dir: ".",
    compose: "docker-compose.yml",
    project: "starci-shop-giay-saga",
    services: ["orders"],
    test: { command: "npm test", scenario: "npm test -- --case {id}", report: "reports/junit.xml", timeoutMs: 900000 },
    files: ["src/checkout.ts"],
    chaos: [],
    tests: [],
    grading: { command: "npm run grader", into: "grader/", scenarios: ["order-crash", "order-dup"] },
}
const BUGS = [{ path: "src/checkout.ts", text: "// c0\n" }]
const HIDDEN = [{ path: "grader/matrix.test.ts", sha256: "a".repeat(64), text: "// SECRET-GRADER\n" }]

const build = async () => {
    const em = mockEntityManager({
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
        ],
    })
    const stored: Array<CareerCourseLabProjectionEntity> = []
    em.findOne.mockImplementation(() => Promise.resolve(stored.at(-1) ?? null))
    em.save.mockImplementation((_entity: unknown, row: unknown) => {
        if (row instanceof CareerCourseLabProjectionEntity) stored.push(row)
        return Promise.resolve(row)
    })
    const content = mock<ObjectStorageContent>()
    holdContentIn(content, "app-objects")
    const moduleRef = await Test.createTestingModule({
        providers: [
            CareerCourseLabProjection,
            { provide: CAREER_ENTITY_MANAGER, useValue: fakeTransaction(em).em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: OBJECT_STORAGE_CONTENT, useValue: content },
        ],
    }).compile()
    const put = (document: unknown) => content.putContent(Buffer.from(JSON.stringify(document)), "application/json")
    const announced = async (revision: number, contract: unknown = CONTRACT): Promise<CourseLabPublishedPayload> => ({
        courseId: "shop-giay",
        lessonId: "saga",
        revision,
        isFree: true,
        lab: { contract: await put(contract), bugs: await put(BUGS), nestjs: null, hidden: await put(HIDDEN) },
    })
    const projection = moduleRef.get(CareerCourseLabProjection)
    const receive = (payload: CourseLabPublishedPayload) =>
        projection.recomputeCourseLab({ payload, sourceEventId: CAREER_CONTENT_EVENT_ID })
    return { projection, em, stored, announced, receive }
}

describe("CareerCourseLabProjection", () => {
    it("gives the relay the lab learning announced: contract, learner files, hidden files and ids", async () => {
        const { projection, stored, announced, receive } = await build()

        await receive(await announced(1))

        await expect(projection.getContract("shop-giay", "saga")).resolves.toEqual(CONTRACT)
        await expect(projection.getLabFiles("shop-giay", "saga", "bugs")).resolves.toEqual(BUGS)
        await expect(projection.getLabFiles("shop-giay", "saga", "framework:nestjs")).resolves.toEqual([])
        await expect(projection.getLabFiles("shop-giay", "saga", "solution")).resolves.toEqual([])
        await expect(projection.getHiddenFiles("shop-giay", "saga")).resolves.toEqual(HIDDEN)
        await expect(projection.getHiddenTestIds("shop-giay", "saga")).resolves.toEqual(["order-crash", "order-dup"])
        expect(JSON.stringify(stored)).not.toContain("SECRET-GRADER")
    })

    it("writes nothing for the same announcement again or for an older one that arrives late", async () => {
        const { projection, stored, announced, receive } = await build()
        const newer = await announced(2, { ...CONTRACT, branch: "c0-new" })

        await receive(newer)
        await receive(newer)
        await receive(await announced(1))

        expect(stored).toHaveLength(1)
        await expect(projection.getContract("shop-giay", "saga")).resolves.toMatchObject({ branch: "c0-new" })
    })

    it("has no lab once it was withdrawn, and an older announcement does not bring it back", async () => {
        const { projection, announced, receive } = await build()
        await receive(await announced(1))
        await receive({ courseId: "shop-giay", lessonId: "saga", revision: 3, isFree: false, lab: null })
        await receive(await announced(2))

        await expect(projection.getContract("shop-giay", "saga")).resolves.toBeNull()
        await expect(projection.getLabFiles("shop-giay", "saga", "bugs")).resolves.toEqual([])
        await expect(projection.getHiddenFiles("shop-giay", "saga")).resolves.toEqual([])
        await expect(projection.getHiddenTestIds("shop-giay", "saga")).resolves.toEqual([])
    })

    it("has no lab for a lesson never announced or a stored contract of another shape", async () => {
        const { projection, announced, receive } = await build()

        await expect(projection.getContract("shop-giay", "saga")).resolves.toBeNull()
        await receive(await announced(1, { lab: "shop-giay" }))
        await expect(projection.getContract("shop-giay", "saga")).resolves.toBeNull()
    })

    it("says a lesson is free when a live lab of it is", async () => {
        const { projection, em } = await build()
        em.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0)

        await expect(projection.getIsFreeLesson("saga")).resolves.toBe(true)
        await expect(projection.getIsFreeLesson("saga")).resolves.toBe(false)
    })
})
