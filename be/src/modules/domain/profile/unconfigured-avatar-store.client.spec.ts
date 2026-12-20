import { Test } from "@nestjs/testing"
import { ProfileErrorCode } from "./errors/profile.error"
import { UnconfiguredAvatarStoreClient } from "./unconfigured-avatar-store.client"

const build = async (): Promise<UnconfiguredAvatarStoreClient> => {
    const moduleRef = await Test.createTestingModule({ providers: [UnconfiguredAvatarStoreClient] }).compile()
    return moduleRef.get(UnconfiguredAvatarStoreClient)
}

describe("UnconfiguredAvatarStoreClient", () => {
    it("refuses an upload and a head with the avatar-unavailable code", async () => {
        const store = await build()

        await expect(store.presignUpload()).rejects.toMatchObject({ code: ProfileErrorCode.AvatarUnavailable })
        await expect(store.head()).rejects.toMatchObject({ code: ProfileErrorCode.AvatarUnavailable })
    })

    it("answers no read address and removes nothing without failing", async () => {
        const store = await build()

        await expect(store.presignRead()).resolves.toBeNull()
        await expect(store.remove()).resolves.toBeUndefined()
    })
})
