import { mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { demoContentOf } from "@tests/fixtures/builders/lesson.builder"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LessonErrorCode } from "./errors/lesson.error"
import { LessonSourceService } from "./lesson-source.service"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"

const COMMIT = "abc1234def5678abc1234def5678abc1234def56"

const entityWithSource = (): LessonVersionEntity =>
    Object.assign(new LessonVersionEntity(), {
        lessonId: "demo-lesson",
        version: COMMIT,
        content: {
            ...demoContentOf(),
            sourceCode: [{ path: "src/index.ts", content: "export const answer = 42\n" }],
            bugsCode: [{ path: "src/bug.ts", content: "export const broken = true\n" }],
        },
    })

const build = async (row: LessonVersionEntity | null) => {
    const em = mockEntityManager({ findOne: [LessonVersionEntity, row] })
    const moduleRef = await Test.createTestingModule({
        providers: [LessonSourceService, { provide: CORE_ENTITY_MANAGER, useValue: em }],
    }).compile()
    return { service: moduleRef.get(LessonSourceService), em }
}

describe("LessonSourceService", () => {
    it("reads a file and searches lines from the live version's source tree", async () => {
        const { service } = await build(entityWithSource())

        const file = await service.read("demo-lesson", "src/index.ts")
        expect(file).toEqual({
            lessonId: "demo-lesson",
            commit: COMMIT,
            path: "src/index.ts",
            content: "export const answer = 42\n",
        })
        await expect(service.search("demo-lesson", "ANSWER")).resolves.toEqual([
            { path: "src/index.ts", line: 1, text: "export const answer = 42" },
        ])
    })

    it("builds and caches tarballs for source and bug packs", async () => {
        const { service } = await build(entityWithSource())

        const pack = await service.archive("demo-lesson")
        const bugs = await service.bugsArchive("demo-lesson")
        expect(pack?.commit).toBe(COMMIT)
        expect(pack?.sha256).toHaveLength(64)
        expect(bugs?.commit).toBe(COMMIT)
        expect(bugs?.sha256).toHaveLength(64)
    })

    it("throws NotFound when a lesson is missing or a file path does not exist", async () => {
        const missing = await build(null)
        await expect(missing.service.tree("demo-lesson")).resolves.toBeNull()
        await expect(missing.service.read("demo-lesson", "src/index.ts")).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })

        const present = await build(entityWithSource())
        await expect(present.service.read("demo-lesson", "src/missing.ts")).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })
    })
})
