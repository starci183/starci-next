import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mockEntityManager, type MockEntityManager } from "@starci/jest-preset"
import type { PracticePatternSummary } from "@modules/events/learning"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { PracticeSummaryProjection } from "./practice-summary.projection"
import { PracticeSummaryProjectionEntity } from "./practice-summary.projection-entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const LEARNER_ID = "11111111-1111-4111-8111-111111111111"
const EVENT_ID = "22222222-2222-4222-8222-222222222222"

const PATTERN: PracticePatternSummary = {
    titleVi: "two-pointers-vi",
    titleEn: "Two pointers",
    problemCount: 12,
    acceptedCount: 5,
    viewedCount: 7,
    language: "ts",
}

const build = async (em: MockEntityManager) => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            PracticeSummaryProjection,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return moduleRef.get(PracticeSummaryProjection)
}

const row = (lastSubmissionAt: Date | null): PracticeSummaryProjectionEntity =>
    Object.assign(new PracticeSummaryProjectionEntity(), {
        id: "33333333-3333-4333-8333-333333333333",
        learnerId: LEARNER_ID,
        solvedCount: 4,
        acceptedSubmissions: 9,
        patterns: { "two-pointers": PATTERN },
        lastSubmissionAt,
        sourceEventId: null,
        updatedAt: NOW,
    })

describe("PracticeSummaryProjection recomputeSummary", () => {
    it("upserts the summary keyed by learner, parsing the last submission time", async () => {
        const em = mockEntityManager({
            findOne: [PracticeSummaryProjectionEntity, null],
            upsert: [PracticeSummaryProjectionEntity, {}],
        })
        fakeTransaction(em)
        const projection = await build(em)

        await projection.recomputeSummary({
            learnerId: LEARNER_ID,
            solvedCount: 4,
            acceptedSubmissions: 9,
            patterns: { "two-pointers": PATTERN },
            lastSubmissionAt: "2026-11-07T00:00:00.000Z",
            sourceEventId: EVENT_ID,
        })

        expect(em.upsert).toHaveBeenCalledWith(
            PracticeSummaryProjectionEntity,
            {
                learnerId: LEARNER_ID,
                solvedCount: 4,
                acceptedSubmissions: 9,
                patterns: { "two-pointers": PATTERN },
                lastSubmissionAt: new Date("2026-11-07T00:00:00.000Z"),
                sourceEventId: EVENT_ID,
                updatedAt: NOW,
            },
            ["learnerId"],
        )
    })

    it("stores null for a learner who never submitted and no source event", async () => {
        const em = mockEntityManager({
            findOne: [PracticeSummaryProjectionEntity, null],
            upsert: [PracticeSummaryProjectionEntity, {}],
        })
        fakeTransaction(em)
        const projection = await build(em)

        await projection.recomputeSummary({
            learnerId: LEARNER_ID,
            solvedCount: 0,
            acceptedSubmissions: 0,
            patterns: {},
            lastSubmissionAt: null,
        })

        expect(em.upsert).toHaveBeenCalledWith(
            PracticeSummaryProjectionEntity,
            expect.objectContaining({ lastSubmissionAt: null, sourceEventId: null }),
            ["learnerId"],
        )
    })
})

describe("PracticeSummaryProjection recomputeSummary over a stored row", () => {
    it("keeps the patterns the event does not name and counts them in the totals", async () => {
        const em = mockEntityManager({
            findOne: [PracticeSummaryProjectionEntity, row(new Date("2026-11-09T00:00:00.000Z"))],
            upsert: [PracticeSummaryProjectionEntity, {}],
        })
        fakeTransaction(em)
        const projection = await build(em)
        const graphs: PracticePatternSummary = { ...PATTERN, titleEn: "Graphs", acceptedCount: 2 }

        await projection.recomputeSummary({
            learnerId: LEARNER_ID,
            solvedCount: 2,
            acceptedSubmissions: 2,
            patterns: { graphs },
            lastSubmissionAt: "2026-11-07T00:00:00.000Z",
        })

        expect(em.upsert).toHaveBeenCalledWith(
            PracticeSummaryProjectionEntity,
            expect.objectContaining({
                solvedCount: 7,
                acceptedSubmissions: 7,
                patterns: { "two-pointers": PATTERN, graphs },
                lastSubmissionAt: new Date("2026-11-09T00:00:00.000Z"),
            }),
            ["learnerId"],
        )
    })

    it("replaces the pattern the event names", async () => {
        const em = mockEntityManager({
            findOne: [PracticeSummaryProjectionEntity, row(null)],
            upsert: [PracticeSummaryProjectionEntity, {}],
        })
        fakeTransaction(em)
        const projection = await build(em)
        const solved: PracticePatternSummary = { ...PATTERN, acceptedCount: 6 }

        await projection.recomputeSummary({
            learnerId: LEARNER_ID,
            solvedCount: 6,
            acceptedSubmissions: 6,
            patterns: { "two-pointers": solved },
            lastSubmissionAt: "2026-11-07T00:00:00.000Z",
        })

        expect(em.upsert).toHaveBeenCalledWith(
            PracticeSummaryProjectionEntity,
            expect.objectContaining({ solvedCount: 6, patterns: { "two-pointers": solved } }),
            ["learnerId"],
        )
    })
})

describe("PracticeSummaryProjection getPracticeSummary", () => {
    it("is null when the learner has no row", async () => {
        const projection = await build(mockEntityManager({ findOne: [PracticeSummaryProjectionEntity, null] }))

        await expect(projection.getPracticeSummary(LEARNER_ID)).resolves.toBeNull()
    })

    it("maps the row with ISO timestamps", async () => {
        const em = mockEntityManager({
            findOne: [PracticeSummaryProjectionEntity, row(new Date("2026-11-07T00:00:00.000Z"))],
        })
        const projection = await build(em)

        await expect(projection.getPracticeSummary(LEARNER_ID)).resolves.toEqual({
            learnerId: LEARNER_ID,
            solvedCount: 4,
            acceptedSubmissions: 9,
            patterns: { "two-pointers": PATTERN },
            lastSubmissionAt: "2026-11-07T00:00:00.000Z",
            updatedAt: NOW.toISOString(),
        })
        expect(em.findOne).toHaveBeenCalledWith(PracticeSummaryProjectionEntity, { where: { learnerId: LEARNER_ID } })
    })

    it("keeps a missing last submission as null", async () => {
        const projection = await build(mockEntityManager({ findOne: [PracticeSummaryProjectionEntity, row(null)] }))

        await expect(projection.getPracticeSummary(LEARNER_ID)).resolves.toEqual(
            expect.objectContaining({ lastSubmissionAt: null }),
        )
    })
})

describe("PracticeSummaryProjection getCompletion", () => {
    it("returns the empty evidence when the learner has no summary", async () => {
        const projection = await build(mockEntityManager({ findOne: [PracticeSummaryProjectionEntity, null] }))

        await expect(
            projection.getCompletion({ learnerId: LEARNER_ID, patternId: "two-pointers", locale: "vi" }),
        ).resolves.toEqual({
            patternId: "two-pointers",
            title: "two-pointers",
            problemCount: 0,
            acceptedCount: 0,
            viewedCount: 0,
            language: null,
        })
    })

    it("returns the empty evidence for a pattern the learner never touched", async () => {
        const projection = await build(mockEntityManager({ findOne: [PracticeSummaryProjectionEntity, row(null)] }))

        await expect(
            projection.getCompletion({ learnerId: LEARNER_ID, patternId: "graphs", locale: "en" }),
        ).resolves.toEqual(expect.objectContaining({ title: "graphs", problemCount: 0 }))
    })

    it("returns the English title and counts for an English lookup", async () => {
        const projection = await build(mockEntityManager({ findOne: [PracticeSummaryProjectionEntity, row(null)] }))

        await expect(
            projection.getCompletion({ learnerId: LEARNER_ID, patternId: "two-pointers", locale: "en" }),
        ).resolves.toEqual({
            patternId: "two-pointers",
            title: "Two pointers",
            problemCount: 12,
            acceptedCount: 5,
            viewedCount: 7,
            language: "ts",
        })
    })

    it("returns the Vietnamese title for a Vietnamese lookup", async () => {
        const projection = await build(mockEntityManager({ findOne: [PracticeSummaryProjectionEntity, row(null)] }))

        await expect(
            projection.getCompletion({ learnerId: LEARNER_ID, patternId: "two-pointers", locale: "vi" }),
        ).resolves.toEqual(expect.objectContaining({ title: "two-pointers-vi" }))
    })
})
