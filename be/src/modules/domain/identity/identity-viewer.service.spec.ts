import "reflect-metadata"
import { Test } from "@nestjs/testing"
import { IdentityViewerService } from "./identity-viewer.service"

describe("IdentityViewerService", () => {
    it("answers the verified roles carried by the current session", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [IdentityViewerService],
        }).compile()
        const subject = moduleRef.get(IdentityViewerService)

        expect(await subject.viewerRoles(["authenticated", "admin"])).toEqual(["authenticated", "admin"])
    })
})
