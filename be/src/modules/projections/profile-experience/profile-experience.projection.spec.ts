import { Test } from "@nestjs/testing"
import { builder, FakeClock, fakeTransaction, mockEntityManager, type MockEntityManager } from "@starci/jest-preset"
import type { OptionalExperienceChangedPublicLine } from "@modules/events/career"
import { CLOCK } from "@modules/platform/clock"
import { IDENTITY_ENTITY_MANAGER } from "@modules/platform/database"
import { ProfileExperienceProjection, type RecomputeProfileExperienceParams } from "./profile-experience.projection"
import { ProfileExperienceProjectionEntity } from "./profile-experience.projection-entity"

const NOW = new Date("2026-12-24T10:00:00.000Z")
const LEARNER = "11111111-1111-4111-8111-111111111111"
const ITEM = "33333333-3333-4333-8333-333333333333"
const EVENT_ID = "22222222-2222-4222-8222-222222222222"

const LINE: NonNullable<OptionalExperienceChangedPublicLine> = {
    line: { vi: "Line vi", en: "English line" },
    part: "essentials",
    verificationCode: "AAAA-BBBB-CCCC",
    signedAt: "2026-12-20T10:00:00.000Z",
    signerRole: "TEACHER",
    subject: { vi: "Lifecycle vi", en: "Lifecycle" },
    evidence: [{ kind: "proved-lesson", count: null }],
}

const fact = (overrides: Partial<RecomputeProfileExperienceParams> = {}): RecomputeProfileExperienceParams => ({
    itemId: ITEM,
    learnerId: LEARNER,
    revision: 4,
    state: "verified",
    publicLine: LINE,
    sourceEventId: EVENT_ID,
    ...overrides,
})

const row = builder<ProfileExperienceProjectionEntity>({
    itemId: ITEM,
    learnerId: LEARNER,
    revision: 4,
    state: "verified",
    publicLine: LINE,
    signedAt: new Date(LINE.signedAt),
    sourceEventId: EVENT_ID,
    updatedAt: NOW,
})

const build = async (em: MockEntityManager) => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProfileExperienceProjection,
            { provide: IDENTITY_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return moduleRef.get(ProfileExperienceProjection)
}

/** A projection whose item is held as given; the lock's two function calls answer a hash. */
const writing = async (held: ProfileExperienceProjectionEntity | null) => {
    const em = mockEntityManager({
        findOne: [ProfileExperienceProjectionEntity, held],
        upsert: [ProfileExperienceProjectionEntity, {}],
    })
    em.query.mockResolvedValue([{ hashtextextended: "1" }])
    fakeTransaction(em)
    return { em, projection: await build(em) }
}

describe("ProfileExperienceProjection recomputeItem", () => {
    it("stores the line of a shown item with its revision and its signature", async () => {
        const { em, projection } = await writing(null)

        await projection.recomputeItem(fact())

        expect(em.upsert).toHaveBeenCalledWith(
            ProfileExperienceProjectionEntity,
            {
                itemId: ITEM,
                learnerId: LEARNER,
                revision: 4,
                state: "verified",
                publicLine: LINE,
                signedAt: new Date(LINE.signedAt),
                sourceEventId: EVENT_ID,
                updatedAt: NOW,
            },
            ["itemId"],
        )
    })

    it("takes the line away when a newer fact hides or revokes the item", async () => {
        const { em, projection } = await writing(row())

        await projection.recomputeItem(fact({ revision: 5, state: "revoked", publicLine: null }))

        expect(em.upsert).toHaveBeenCalledWith(
            ProfileExperienceProjectionEntity,
            expect.objectContaining({ revision: 5, state: "revoked", publicLine: null, signedAt: null }),
            ["itemId"],
        )
    })

    it("does not bring a revoked item back when an older fact arrives late", async () => {
        const { em, projection } = await writing(row({ revision: 5, state: "revoked", publicLine: null }))

        await projection.recomputeItem(fact({ revision: 4 }))

        expect(em.upsert).not.toHaveBeenCalled()
    })
})

describe("ProfileExperienceProjection getPublicLines", () => {
    const read = async (held: ProfileExperienceProjectionEntity = row()) => {
        const projection = await build(mockEntityManager({ find: [ProfileExperienceProjectionEntity, [held]] }))
        return projection.getPublicLines({ learnerId: LEARNER, locale: "en" })
    }

    it("answers a verified item its learner shows, in the asked locale", async () => {
        await expect(read()).resolves.toEqual([
            {
                line: "English line",
                source: "essentials",
                verificationCode: "AAAA-BBBB-CCCC",
                signedAt: LINE.signedAt,
                signerRole: "TEACHER",
                subject: "Lifecycle",
                evidence: [{ kind: "proved-lesson", count: null }],
            },
        ])
    })

    it("never answers a revoked item, even if its row still held a line", async () => {
        await expect(read(row({ state: "revoked" }))).resolves.toEqual([])
    })

    it("never answers an item its learner does not show", async () => {
        await expect(read(row({ publicLine: null }))).resolves.toEqual([])
    })
})
