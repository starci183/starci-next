import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { IDENTITY_ENTITY_MANAGER } from "@modules/platform/database"
import { ProfileErrorCode } from "./errors/profile.error"
import { ProfileLearnerEntity } from "./persistence/entities/profile-learner.entity"
import { CV_NEUTRAL_NAME } from "./profile-cv.policy"
import { PROFILE_EXPERIENCE, type ProfileExperienceSource } from "./profile-experience.port"
import type { PublicCvLine } from "./profile.contracts"
import { ProfileCvService } from "./profile-cv.service"
import { ProfileService } from "./profile.service"

const LEARNER = "20000000-0000-4000-8000-000000000006"
const NOW = new Date("2026-11-18T03:00:00.000Z")

interface CvRowInput {
    readonly cvSlug?: string | null
    readonly cvPublic?: boolean
    readonly displayName?: string | null
    readonly accountName?: string | null
    readonly avatarKey?: string | null
}

const cvEntity = (input: CvRowInput = {}): ProfileLearnerEntity =>
    Object.assign(new ProfileLearnerEntity(), {
        id: "prof-1",
        learnerId: LEARNER,
        cvSlug: input.cvSlug === undefined ? "nguyen-van-a" : input.cvSlug,
        cvPublic: input.cvPublic ?? false,
        displayName: input.displayName ?? null,
        accountName: input.accountName ?? null,
        avatarKey: input.avatarKey ?? null,
        avatarContentType: null,
        avatarSize: null,
        avatarUpdatedAt: null,
        updatedAt: NOW,
    })

const LINE: PublicCvLine = {
    line: "Built a request pipeline",
    source: "essentials",
    verificationCode: "AAAA-BBBB-CCCC",
    signedAt: "2026-11-17T03:00:00.000Z",
    signerRole: "TEACHER",
    subject: "Request lifecycle",
    evidence: [{ kind: "proved-lesson", count: null }],
}

const build = async (held: ProfileLearnerEntity | null = cvEntity()) => {
    const em = mockEntityManager({
        findOne: [ProfileLearnerEntity, held],
        insert: [ProfileLearnerEntity, { identifiers: [] }],
        update: [ProfileLearnerEntity, { affected: 1 }],
    })
    const profiles = mock<ProfileService>()
    profiles.avatarUrlOf.mockResolvedValue("https://store.example/avatar")
    const experience = mock<ProfileExperienceSource>()
    experience.getVerifiedCount.mockResolvedValue(3)
    experience.getPublicLines.mockResolvedValue([LINE])
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProfileCvService,
            { provide: IDENTITY_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: ProfileService, useValue: profiles },
            { provide: PROFILE_EXPERIENCE, useValue: experience },
        ],
    }).compile()
    return { service: moduleRef.get(ProfileCvService), em, profiles, experience }
}

describe("ProfileCvService", () => {
    it("returns the existing CV link with the number of verified items of the learner", async () => {
        const { service, experience } = await build(cvEntity({ cvSlug: "jane-doe", cvPublic: false }))

        await expect(service.link({ learnerId: LEARNER, accountName: "Jane Doe" })).resolves.toEqual({
            slug: "jane-doe",
            path: "/cv/jane-doe",
            isPublic: false,
            verifiedCount: 3,
        })
        expect(experience.getVerifiedCount).toHaveBeenCalledWith(LEARNER)
    })

    it("updates CV visibility", async () => {
        const { service, em } = await build(cvEntity({ cvSlug: "jane-doe", cvPublic: true }))

        const view = await service.setVisibility({ learnerId: LEARNER, accountName: "Jane", isPublic: true })

        expect(em.update).toHaveBeenCalled()
        expect(view.isPublic).toBe(true)
    })

    it("returns public CV details and falls back to neutral name when display and account names are absent", async () => {
        const named = await build(
            cvEntity({ cvSlug: "jane-doe", cvPublic: true, displayName: null, accountName: "jdoe", avatarKey: null }),
        )
        const bare = await build(
            cvEntity({ cvSlug: "jane-doe", cvPublic: true, displayName: null, accountName: null, avatarKey: null }),
        )

        await expect(named.service.publicCv({ slug: "jane-doe", locale: "vi" })).resolves.toMatchObject({
            displayName: "jdoe",
            avatarUrl: null,
        })
        await expect(bare.service.publicCv({ slug: "jane-doe", locale: "vi" })).resolves.toMatchObject({
            displayName: CV_NEUTRAL_NAME,
        })
        expect(named.profiles.avatarUrlOf).not.toHaveBeenCalled()
    })

    it("shows the public lines of the learner in the asked locale", async () => {
        const { service, experience } = await build(cvEntity({ cvSlug: "jane-doe", cvPublic: true }))

        const cv = await service.publicCv({ slug: "jane-doe", locale: "en" })

        expect(cv.lines).toEqual([LINE])
        expect(experience.getPublicLines).toHaveBeenCalledWith({ learnerId: LEARNER, locale: "en" })
    })

    it("fails instead of showing an empty CV when the experience cannot be read", async () => {
        const { service, experience } = await build(cvEntity({ cvSlug: "jane-doe", cvPublic: true }))
        experience.getPublicLines.mockRejectedValue(new Error("read model down"))

        await expect(service.publicCv({ slug: "jane-doe", locale: "en" })).rejects.toThrow("read model down")
    })

    it("refuses a private or unknown CV with CvNotFound and reads no experience", async () => {
        const { service, experience } = await build(null)

        await expect(service.publicCv({ slug: "nobody", locale: "en" })).rejects.toMatchObject({
            code: ProfileErrorCode.CvNotFound,
        })
        expect(experience.getPublicLines).not.toHaveBeenCalled()
    })
})
