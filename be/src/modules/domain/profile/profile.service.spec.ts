import { Test } from "@nestjs/testing"
import { FakeClock, builder, fakeIds, mock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { IDENTITY_ENTITY_MANAGER } from "@modules/platform/database"
import { IDS } from "@modules/platform/ids"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { AccountPresenceService } from "@modules/domain/identity"
import { ProfileErrorCode } from "./errors/profile.error"
import { ProfileLearnerEntity } from "./persistence/entities/profile-learner.entity"
import { PROFILE_OPTIONS } from "./profile.decorators"
import { PROFILE_AVATAR_STORE, type AvatarStorePort } from "./profile-store.port"
import { ProfileLogEvent } from "./profile.log-events"
import type { ProfileOptions } from "./profile.options"
import { ProfileService } from "./profile.service"

const LEARNER = "20000000-0000-4000-8000-000000000006"
const NONCE = "00000000-0000-4000-8000-000000000001"
const NOW = new Date("2026-11-17T03:00:00.000Z")
const OWN_KEY = `avatars/${LEARNER}/${NONCE}.png`
const OLD_KEY = `avatars/${LEARNER}/30000000-0000-4000-8000-000000000003.jpg`

interface ProfileRowInput {
    readonly displayName?: string | null
    readonly avatarKey?: string | null
    readonly avatarContentType?: string | null
    readonly avatarSize?: number | null
    readonly avatarUpdatedAt?: Date | null
}

const learnerRow = (input: ProfileRowInput = {}): ProfileLearnerEntity =>
    Object.assign(new ProfileLearnerEntity(), {
        id: "prof-1",
        learnerId: LEARNER,
        displayName: input.displayName ?? null,
        avatarKey: input.avatarKey ?? null,
        avatarContentType: input.avatarContentType ?? null,
        avatarSize: input.avatarSize ?? null,
        avatarUpdatedAt: input.avatarUpdatedAt ?? null,
        cvSlug: null,
        cvPublic: false,
        accountName: null,
        updatedAt: NOW,
    })

const build = async (row: ProfileLearnerEntity | null = null, options: Partial<ProfileOptions> = {}) => {
    const em = mockEntityManager({
        findOne: [ProfileLearnerEntity, row],
        upsert: [ProfileLearnerEntity, { identifiers: [], generatedMaps: [] }],
        update: [ProfileLearnerEntity, { affected: 1 }],
    })
    const store = mock<AvatarStorePort>()
    const logger = mock<Logger>()
    const accounts = mock<AccountPresenceService>()
    accounts.live.mockImplementation((ids) => Promise.resolve(new Set(ids)))
    store.presignRead.mockResolvedValue("https://store.example/read")
    store.presignUpload.mockResolvedValue({
        url: "https://store.example/put",
        headers: { "Content-Type": "image/png", "Content-Length": "100" },
        expiresAt: "2026-11-17T03:05:00.000Z",
    })
    store.head.mockResolvedValue({ size: 100, contentType: "image/png" })
    store.remove.mockResolvedValue(undefined)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProfileService,
            { provide: AccountPresenceService, useValue: accounts },
            { provide: IDENTITY_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: IDS, useValue: fakeIds() },
            { provide: LOGGER, useValue: logger },
            { provide: PROFILE_AVATAR_STORE, useValue: store },
            { provide: PROFILE_OPTIONS, useValue: builder<Partial<ProfileOptions>>({})(options) },
        ],
    }).compile()
    return { service: moduleRef.get(ProfileService), em, store, logger, accounts }
}

describe("ProfileService read", () => {
    it("shows no name and no avatar for a learner with no row, with the limits the browser checks", async () => {
        const { service } = await build()

        const profile = await service.read(LEARNER, "vi")

        expect(profile).toEqual({
            displayName: null,
            avatarUrl: null,
            avatarUpdatedAt: null,
            goal: null,
            limits: { maxBytes: 2 * 1024 * 1024, contentTypes: ["image/png", "image/jpeg", "image/webp"], nameMax: 60 },
        })
    })

    it("shows the name and a signed address of the avatar", async () => {
        const { service, store } = await build(
            learnerRow({
                displayName: "An",
                avatarKey: OWN_KEY,
                avatarContentType: "image/png",
                avatarSize: 100,
                avatarUpdatedAt: NOW,
            }),
        )

        const profile = await service.read(LEARNER, "en")

        expect(profile).toMatchObject({
            displayName: "An",
            avatarUrl: "https://store.example/read",
            goal: null,
        })
        expect(store.presignRead).toHaveBeenCalledWith(OWN_KEY)
    })

    it("shows no avatar and logs when the store cannot sign a read, and still answers", async () => {
        const { service, store, logger } = await build(
            learnerRow({ avatarKey: OWN_KEY, avatarContentType: "image/png", avatarSize: 100 }),
        )
        const cause = new Error("store down")
        store.presignRead.mockRejectedValue(cause)

        const profile = await service.read(LEARNER, "vi")

        expect(profile.avatarUrl).toBeNull()
        expect(logger.error).toHaveBeenCalledWith(ProfileLogEvent.AvatarReadFailed, cause, { key: OWN_KEY })
    })
})

describe("ProfileService setDisplayName", () => {
    it("stores a trimmed name at the clock time", async () => {
        const { service, em } = await build()

        await service.setDisplayName(LEARNER, "  An  ", "vi")

        expect(em.upsert).toHaveBeenCalledWith(
            ProfileLearnerEntity,
            { learnerId: LEARNER, displayName: "An", updatedAt: NOW },
            ["learnerId"],
        )
    })

    it("clears the name on an empty one and refuses an invalid one before writing", async () => {
        const { service, em } = await build()

        await service.setDisplayName(LEARNER, "", "vi")
        await expect(service.setDisplayName(LEARNER, "x".repeat(61), "vi")).rejects.toMatchObject({
            code: ProfileErrorCode.NameInvalid,
        })

        expect(em.upsert).toHaveBeenCalledTimes(1)
    })
})

describe("ProfileService avatar lifecycle", () => {
    it("signs an upload that fixes the type and exact size under the learner own key", async () => {
        const { service, store } = await build()

        const upload = await service.requestAvatarUpload({ learnerId: LEARNER, contentType: "image/png", size: 100 })

        expect(store.presignUpload).toHaveBeenCalledWith(OWN_KEY, {
            contentType: "image/png",
            contentLength: 100,
            expiresIn: 300,
        })
        expect(upload).toMatchObject({ key: OWN_KEY, method: "PUT", url: "https://store.example/put" })
    })

    it("confirms an uploaded avatar and discards the previous one", async () => {
        const { service, em, store } = await build(learnerRow({ avatarKey: OLD_KEY }))

        await service.confirmAvatar({
            learnerId: LEARNER,
            key: OWN_KEY,
            contentType: "image/png",
            size: 100,
            locale: "vi",
        })

        expect(em.upsert).toHaveBeenCalled()
        expect(store.remove).toHaveBeenCalledWith(OLD_KEY)
    })

    it("removes the avatar and deletes its stored object", async () => {
        const { service, em, store } = await build(learnerRow({ avatarKey: OLD_KEY }))

        await service.removeAvatar(LEARNER, "vi")

        expect(em.update).toHaveBeenCalled()
        expect(store.remove).toHaveBeenCalledWith(OLD_KEY)
    })
})

describe("ProfileService names", () => {
    const OTHER = "20000000-0000-4000-8000-000000000007"

    it("answers each asked account with its chosen name, else its account name, never an email, else null", async () => {
        const { service, em } = await build()
        const bare = "20000000-0000-4000-8000-000000000008"
        em.find.mockResolvedValue([
            Object.assign(learnerRow({ displayName: "Tran Minh" }), { accountName: "tran.minh" }),
            Object.assign(learnerRow(), { learnerId: OTHER, accountName: "minh@example.com" }),
        ])

        const names = await service.names({ roles: ["TEACHER"], accountIds: [LEARNER, OTHER, bare] })

        expect(names).toEqual([
            { accountId: LEARNER, displayName: "Tran Minh" },
            { accountId: OTHER, displayName: null },
            { accountId: bare, displayName: null },
        ])
        expect(em.find).toHaveBeenCalledTimes(1)
    })

    it("leaves out an id no account has", async () => {
        const { service, accounts, em } = await build()
        em.find.mockResolvedValue([])
        accounts.live.mockResolvedValue(new Set([LEARNER]))

        const names = await service.names({ roles: ["TEACHER"], accountIds: [LEARNER, OTHER] })

        expect(names).toEqual([{ accountId: LEARNER, displayName: null }])
    })

    it("keeps two accounts of one name apart by their ids", async () => {
        const { service, em } = await build()
        em.find.mockResolvedValue([
            learnerRow({ displayName: "Tran Minh" }),
            Object.assign(learnerRow({ displayName: "Tran Minh" }), { learnerId: OTHER }),
        ])

        const names = await service.names({ roles: ["TEACHER"], accountIds: [LEARNER, OTHER] })

        expect(names.map((each) => each.accountId)).toEqual([LEARNER, OTHER])
    })

    it("refuses more ids than one list holds, before reading", async () => {
        const { service, em } = await build()
        const many = Array.from({ length: 501 }, (_unused, index) => `account-${index}`)

        await expect(service.names({ roles: ["TEACHER"], accountIds: many })).rejects.toMatchObject({
            code: ProfileErrorCode.NamesTooMany,
        })
        expect(em.find).not.toHaveBeenCalled()
    })

    it("refuses anyone but the teacher before reading", async () => {
        const { service, em } = await build()

        await expect(service.names({ roles: ["REVIEWER"], accountIds: [OTHER] })).rejects.toMatchObject({
            code: ProfileErrorCode.NamesForbidden,
        })
        expect(em.find).not.toHaveBeenCalled()
    })
})
