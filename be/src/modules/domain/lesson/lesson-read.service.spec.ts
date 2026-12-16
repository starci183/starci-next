import { builder, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import type { MockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { demoContentOf, demoModuleStepsOf } from "@tests/fixtures/builders/lesson.builder"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LessonErrorCode } from "./errors/lesson.error"
import type { LessonWorkspaceVariant } from "./lesson.contracts"
import type { LessonOpenerQuestion } from "./lesson-essential.contracts"
import { LessonEntitlementService } from "./lesson-entitlement.service"
import { LessonReadService } from "./lesson-read.service"
import type { LessonCatalogFilter } from "./lesson-read.contracts"
import { LessonTopicEntity } from "./persistence/entities/lesson-topic.entity"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"

const LEARNER = "10000000-0000-4000-8000-000000000051"

const build = async (em: MockEntityManager, isPremium = false) => {
    const entitlement = mock<LessonEntitlementService>()
    entitlement.hasActiveEntitlement.mockResolvedValue(isPremium)
    const moduleRef = await Test.createTestingModule({
        providers: [
            LessonReadService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: LessonEntitlementService, useValue: entitlement },
        ],
    }).compile()
    return { service: moduleRef.get(LessonReadService), entitlement }
}

const filterOf = builder<LessonCatalogFilter>({
    locale: "vi",
    group: null,
    topic: null,
    category: null,
    difficulty: null,
    language: null,
    provider: null,
    q: null,
})

const versionEntityOf = builder<LessonVersionEntity>({
    id: "v-id",
    lessonId: "demo-lesson",
    version: "v1",
    contentHash: "h",
    status: "published",
    category: "system-design",
    group: "distributed",
    topic: "communication-patterns",
    difficulty: "intermediate",
    minutesRead: 95,
    implementation: "typescript",
    sortIndex: 0,
    sourceKey: null,
    titles: { vi: "A title", en: "A title" },
    descriptions: { vi: "A description", en: "A description" },
    sourceHashes: {},
    content: demoContentOf(),
    importedAt: new Date("2026-11-08T00:00:00.000Z"),
})

const topicEntityOf = builder<LessonTopicEntity>({
    id: "t-id",
    topic: "communication-patterns",
    title: "Communication patterns",
    sourceNote: "Demo course module 0",
    description: null,
    prerequisites: null,
    related: null,
    path: demoModuleStepsOf(0),
    ref: "v1",
    importedAt: new Date("2026-11-08T00:00:00.000Z"),
})

describe("LessonReadService catalog", () => {
    it("lists the live lessons as catalog items, applying filters and reading topic titles", async () => {
        const em = mockEntityManager({
            find: [LessonTopicEntity, [topicEntityOf()]],
        })
        queueQueryBuilders(em, [
            {
                getMany: [
                    versionEntityOf({ titles: { vi: "Probe", en: "Probe" } }),
                    versionEntityOf({
                        lessonId: "b",
                        implementation: "agnostic",
                        titles: { vi: "Probe B", en: "Probe B" },
                    }),
                ],
            },
        ])
        const { service } = await build(em)
        const filter = filterOf({
            locale: "en",
            group: "infra",
            topic: "kubernetes",
            category: "devops",
            difficulty: "foundation",
            language: "go",
            provider: null,
            q: "probe",
        })

        const items = await service.catalog(filter)

        expect(items.map((item) => [item.id, item.languages])).toEqual([
            ["demo-lesson", ["typescript"]],
            ["b", []],
        ])
    })

    it("applies no filter when none is given and returns empty when provider is filtered", async () => {
        const em = mockEntityManager()
        queueQueryBuilders(em, [{ getMany: [] }])
        const { service } = await build(em)

        await expect(service.catalog(filterOf())).resolves.toEqual([])
        await expect(service.catalog(filterOf({ provider: "aws" }))).resolves.toEqual([])
    })
})

describe("LessonReadService find", () => {
    it("projects the live lesson for a learner without Premium after checking entitlement", async () => {
        const em = mockEntityManager({
            findOne: [
                [LessonVersionEntity, versionEntityOf()],
                [LessonTopicEntity, topicEntityOf()],
            ],
        })
        const { service } = await build(em, false)

        const view = await service.find({ id: "demo-lesson", locale: "vi", learnerId: LEARNER })

        expect(view.isPremium).toBe(false)
        expect(view.sections.map((section) => section.locked)).toEqual([false, true, true, true, true, true])
    })

    it("opens every phase and the workspace for a learner with Premium", async () => {
        const em = mockEntityManager({
            findOne: [
                [LessonVersionEntity, versionEntityOf()],
                [LessonTopicEntity, topicEntityOf()],
            ],
        })
        const { service } = await build(em, true)

        const view = await service.find({ id: "demo-lesson", locale: "en", learnerId: LEARNER })

        expect(view.sections.every((section) => !section.locked)).toBe(true)
        expect(view.workspace?.files).toHaveLength(2)
    })

    it("refuses a lesson that is not live, without checking entitlement", async () => {
        const em = mockEntityManager({ findOne: [LessonVersionEntity, null] })
        const { service, entitlement } = await build(em)

        await expect(service.find({ id: "gone", locale: "vi", learnerId: LEARNER })).rejects.toMatchObject({
            code: LessonErrorCode.NotFound,
        })
        expect(entitlement.hasActiveEntitlement).not.toHaveBeenCalled()
    })
})

describe("LessonReadService topic", () => {
    const topic = topicEntityOf({ topic: "demo-topic", title: "Demo topic" })
    const lesson = versionEntityOf({
        lessonId: "demo-lesson",
        group: "backend",
        sourceKey: "courses/demo-course/modules/0-demo-module/contents/1-second",
        titles: { vi: "vi: Demo lesson", en: "en: Demo lesson" },
    })

    it("reads the topic with the group of its first published lesson and the path linked to the lessons", async () => {
        const em = mockEntityManager({
            findOne: [LessonTopicEntity, topic],
            find: [LessonVersionEntity, [lesson]],
        })
        const { service } = await build(em)

        const view = await service.topic({ topic: "demo-topic", locale: "vi" })

        expect(view.group).toBe("backend")
        expect(view.path.map((step) => step.lessonId)).toEqual([null, "demo-lesson"])
    })

    it("reads the title and listed state of the related topics", async () => {
        const em = mockEntityManager({
            findOne: [LessonTopicEntity, topicEntityOf({ ...topic, related: ["plain-topic", "later-topic"] })],
            find: [
                [LessonVersionEntity, [lesson]],
                [LessonTopicEntity, [topicEntityOf({ topic: "plain-topic", title: "Plain topic" })]],
                [LessonVersionEntity, [versionEntityOf({ topic: "plain-topic" })]],
            ],
        })
        const { service } = await build(em)

        const view = await service.topic({ topic: "demo-topic", locale: "vi" })

        expect(view.related).toEqual([
            { id: "plain-topic", title: "Plain topic", listed: true },
            { id: "later-topic", title: "later-topic", listed: false },
        ])
    })

    it("does not find a topic nobody stored, nor a topic with no published lesson", async () => {
        const unknown = await build(
            mockEntityManager({
                findOne: [LessonTopicEntity, null],
                find: [LessonVersionEntity, []],
            }),
        )
        const unpublished = await build(
            mockEntityManager({
                findOne: [LessonTopicEntity, topic],
                find: [LessonVersionEntity, []],
            }),
        )

        await expect(unknown.service.topic({ topic: "gone", locale: "vi" })).rejects.toMatchObject({
            code: "LESSON_TOPIC_NOT_FOUND",
        })
        await expect(unpublished.service.topic({ topic: "demo-topic", locale: "vi" })).rejects.toMatchObject({
            code: "LESSON_TOPIC_NOT_FOUND",
        })
    })
})

describe("LessonReadService workspaceArchive", () => {
    const variant: LessonWorkspaceVariant = {
        language: "typescript",
        runtime: "node 22",
        files: [{ path: "src/a.ts", role: "source", content: "A" }],
        commands: { unix: "npm test" },
    }
    const entityWith = (workspaces: ReadonlyArray<LessonWorkspaceVariant>): LessonVersionEntity =>
        versionEntityOf({ content: { ...demoContentOf(), workspaces } })

    it("zips the workspace of the language for a Premium learner", async () => {
        const em = mockEntityManager({
            findOne: [
                [LessonVersionEntity, entityWith([variant])],
                [LessonTopicEntity, topicEntityOf()],
            ],
        })
        const { service } = await build(em, true)

        const archive = await service.workspaceArchive({
            id: "demo-lesson",
            language: "typescript",
            learnerId: LEARNER,
        })

        expect(archive.fileName).toBe("demo-lesson-typescript.zip")
        expect(archive.disposition).toBe('attachment; filename="demo-lesson-typescript.zip"')
        expect(archive.content.subarray(0, 4).toString("hex")).toBe("504b0304")
    })

    it("refuses a learner without Premium before building anything", async () => {
        const em = mockEntityManager({
            findOne: [
                [LessonVersionEntity, entityWith([variant])],
                [LessonTopicEntity, topicEntityOf()],
            ],
        })
        const { service } = await build(em, false)

        await expect(
            service.workspaceArchive({ id: "demo-lesson", language: "typescript", learnerId: LEARNER }),
        ).rejects.toMatchObject({ code: LessonErrorCode.PremiumRequired })
    })

    it("is not found for a language the lesson does not ship and for a lesson that is not live", async () => {
        const em = mockEntityManager({
            findOne: [
                [LessonVersionEntity, entityWith([variant])],
                [LessonTopicEntity, topicEntityOf()],
            ],
        })
        const { service } = await build(em, true)
        const none = await build(mockEntityManager({ findOne: [LessonVersionEntity, null] }), true)

        await expect(
            service.workspaceArchive({ id: "demo-lesson", language: "go", learnerId: LEARNER }),
        ).rejects.toMatchObject({ code: LessonErrorCode.NotFound })
        await expect(
            none.service.workspaceArchive({ id: "x", language: "go", learnerId: LEARNER }),
        ).rejects.toMatchObject({ code: LessonErrorCode.NotFound })
    })
})

describe("LessonReadService read", () => {
    it("projects the live lesson as a reader with or without Premium, asking no learner", async () => {
        const em = mockEntityManager({
            findOne: [
                [LessonVersionEntity, versionEntityOf()],
                [LessonTopicEntity, topicEntityOf()],
            ],
        })
        const { service, entitlement } = await build(em)

        const open = await service.read({ id: "demo-lesson", locale: "vi", isPremium: false })
        const full = await service.read({ id: "demo-lesson", locale: "en", isPremium: true })

        expect(entitlement.hasActiveEntitlement).not.toHaveBeenCalled()
        expect(open.sections.map((section) => section.locked)).toEqual([false, true, true, true, true, true])
        expect(full.sections.every((section) => !section.locked)).toBe(true)
        await expect(
            (await build(mockEntityManager({ findOne: [LessonVersionEntity, null] }))).service.read({
                id: "gone",
                locale: "vi",
                isPremium: true,
            }),
        ).rejects.toMatchObject({ code: LessonErrorCode.NotFound })
    })
})

describe("LessonReadService openerAnswers", () => {
    const opener = (locale: "vi" | "en"): Array<LessonOpenerQuestion> => [
        {
            id: "q1",
            prompt: "Q1",
            choices: ["a", "b"],
            correctIndex: 1,
            explanation: `RIGHT-${locale}`,
            choiceExplanations: [`WRONG-${locale}`, `RIGHT-${locale}`],
        },
        { id: "q2", prompt: "Q2", choices: ["a", "b"], correctIndex: 0, explanation: "KEY-OF-Q2" },
    ]
    const entityWithOpener = (): LessonVersionEntity => {
        const content = demoContentOf()
        const withOpener = (locale: "vi" | "en") => ({
            ...content.locales[locale],
            essential: {
                opener: opener(locale),
                source: null,
                invariants: [],
                architecture: null,
                codeWalk: [],
                scenarios: [],
                challenges: [],
            },
        })
        return versionEntityOf({ content: { ...content, locales: { vi: withOpener("vi"), en: withOpener("en") } } })
    }

    it("releases the key of exactly the questions the caller names, in the asked locale", async () => {
        const { service } = await build(mockEntityManager({ findOne: [LessonVersionEntity, entityWithOpener()] }))

        const answers = await service.openerAnswers({ id: "demo-lesson", locale: "en", activityIds: ["opener.q1"] })

        expect(answers).toEqual([
            {
                questionId: "q1",
                activityId: "opener.q1",
                correctChoiceId: "c1",
                explanation: "RIGHT-en",
                choices: [
                    { id: "c0", label: "a", isCorrect: false, explanation: "WRONG-en" },
                    { id: "c1", label: "b", isCorrect: true, explanation: "RIGHT-en" },
                ],
            },
        ])
        expect(JSON.stringify(answers)).not.toContain("KEY-OF-Q2")
    })

    it("releases nothing when no activity is named, the lesson is not live or it has no opener", async () => {
        const { service } = await build(mockEntityManager({ findOne: [LessonVersionEntity, entityWithOpener()] }))
        expect(await service.openerAnswers({ id: "demo-lesson", locale: "vi", activityIds: [] })).toEqual([])
        const gone = await build(mockEntityManager({ findOne: [LessonVersionEntity, null] }))
        expect(await gone.service.openerAnswers({ id: "x", locale: "vi", activityIds: ["opener.q1"] })).toEqual([])
        const plain = await build(mockEntityManager({ findOne: [LessonVersionEntity, versionEntityOf()] }))
        expect(
            await plain.service.openerAnswers({ id: "demo-lesson", locale: "vi", activityIds: ["opener.q1"] }),
        ).toEqual([])
    })
})
