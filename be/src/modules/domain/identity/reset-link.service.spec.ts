import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager } from "@starci/jest-preset"
import { IsNull, MoreThan } from "typeorm"
import { digestOf } from "@modules/integrations/passport"
import { CLOCK } from "@modules/platform/clock"
import { IDENTITY_ENTITY_MANAGER } from "@modules/platform/database"
import { IdentityEmailTokenEntity } from "./persistence/entities"
import { ResetLinkService } from "./reset-link.service"

const NOW = new Date("2026-12-23T08:00:00.000Z")
const TOKEN = "the-token-of-the-link"

const build = async (row: IdentityEmailTokenEntity | null) => {
    const entityManager = mockEntityManager({ findOne: [IdentityEmailTokenEntity, row] })
    const moduleRef = await Test.createTestingModule({
        providers: [
            ResetLinkService,
            { provide: IDENTITY_ENTITY_MANAGER, useValue: entityManager },
            { provide: CLOCK, useValue: new FakeClock(NOW.toISOString()) },
        ],
    }).compile()
    return { links: moduleRef.get(ResetLinkService), entityManager }
}

describe("ResetLinkService.isUsable", () => {
    it("looks for an unspent, unexpired reset token by its digest and changes nothing", async () => {
        const { links, entityManager } = await build(Object.assign(new IdentityEmailTokenEntity(), { id: "t-1" }))

        await expect(links.isUsable(TOKEN)).resolves.toBe(true)

        expect(entityManager.findOne).toHaveBeenCalledWith(IdentityEmailTokenEntity, {
            select: { id: true },
            where: { tokenHash: digestOf(TOKEN), purpose: "reset", usedAt: IsNull(), expiresAt: MoreThan(NOW) },
        })
        expect(entityManager.update).not.toHaveBeenCalled()
    })

    it("answers no when no live link carries the token", async () => {
        const { links } = await build(null)

        await expect(links.isUsable("nothing")).resolves.toBe(false)
    })
})
