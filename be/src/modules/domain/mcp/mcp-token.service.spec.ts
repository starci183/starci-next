import { Test } from "@nestjs/testing"
import { IsNull } from "typeorm"
import { FakeClock, mock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { McpErrorCode } from "./errors/mcp.error"
import { MCP_OPTIONS } from "./mcp.decorators"
import { MCP_DISABLED_ACCOUNTS, type McpDisabledAccountsPort } from "./mcp-disabled-accounts.port"
import { McpTokenService } from "./mcp-token.service"
import { mcpTokenDigest, mcpTokenSecret } from "./mcp-token.policy"
import { McpTokenEntity } from "./persistence/entities/mcp-token.entity"

const LEARNER = "b8099f0e-58c7-4685-8292-f3a49ec994b1"
const NOW = "2026-11-17T02:00:00.000Z"

const makeToken = (): McpTokenEntity =>
    Object.assign(new McpTokenEntity(), {
        tokenId: "t1",
        learnerId: LEARNER,
        name: "Claude",
        hint: "abcd",
        tokenDigest: "d",
        createdAt: new Date(NOW),
        lastUsedAt: null,
        revokedAt: null,
    })

interface TokenSpecStubs {
    readonly existing?: ReadonlyArray<McpTokenEntity>
    readonly found?: McpTokenEntity | null
    readonly affected?: number
    readonly tokenLimit?: number
}

const build = async (stubs: TokenSpecStubs = {}) => {
    const em = mockEntityManager({
        find: [McpTokenEntity, stubs.existing ?? []],
        findOne: [McpTokenEntity, stubs.found === undefined ? makeToken() : stubs.found],
        save: [McpTokenEntity, makeToken()],
        update: [McpTokenEntity, { affected: stubs.affected ?? 1 }],
    })
    const disabled = mock<McpDisabledAccountsPort>()
    disabled.getIsDisabled.mockResolvedValue(false)
    const mcpOptions = {
        tokenLimit: stubs.tokenLimit ?? 2,
        publicUrl: null,
        embed: null,
        qdrant: null,
    }
    const moduleRef = await Test.createTestingModule({
        providers: [
            McpTokenService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: MCP_OPTIONS, useValue: mcpOptions },
            { provide: MCP_DISABLED_ACCOUNTS, useValue: disabled },
        ],
    }).compile()
    return { service: moduleRef.get(McpTokenService), em, disabled }
}

describe("McpTokenService", () => {
    it("proves the learner of a working token by its digest and refuses everything else without asking the database", async () => {
        const secret = mcpTokenSecret()
        const valid = await build({ found: makeToken() })
        const missing = await build({ found: null })

        expect(await valid.service.authenticate(`Bearer ${secret}`)).toBe(LEARNER)
        expect(valid.em.findOne).toHaveBeenCalledWith(McpTokenEntity, {
            select: { tokenId: true, learnerId: true },
            where: { tokenDigest: mcpTokenDigest(secret), revokedAt: IsNull() },
        })
        await expect(missing.service.authenticate(`Bearer ${secret}`)).rejects.toMatchObject({
            code: McpErrorCode.TokenInvalid,
        })

        valid.em.findOne.mockClear()
        await expect(valid.service.authenticate(undefined)).rejects.toMatchObject({ code: McpErrorCode.TokenInvalid })
        await expect(valid.service.authenticate("")).rejects.toMatchObject({ code: McpErrorCode.TokenInvalid })
        await expect(valid.service.authenticate("Bearer x")).rejects.toMatchObject({ code: McpErrorCode.TokenInvalid })
        await expect(valid.service.authenticate(`Basic ${secret}`)).rejects.toMatchObject({
            code: McpErrorCode.TokenInvalid,
        })
        expect(valid.em.findOne).not.toHaveBeenCalled()
    })

    it("refuses the working token of a disabled account, leaves it unrevoked, and takes it again when the account stands", async () => {
        const { service, em, disabled } = await build()
        const secret = mcpTokenSecret()
        disabled.getIsDisabled.mockResolvedValueOnce(true)

        await expect(service.authenticate(`Bearer ${secret}`)).rejects.toMatchObject({ code: McpErrorCode.TokenInvalid })

        expect(em.update).not.toHaveBeenCalled()
        await expect(service.authenticate(`Bearer ${secret}`)).resolves.toBe(LEARNER)
    })

    it("shows the secret once, stores only its digest and refuses past the limit", async () => {
        const { service, em } = await build({ existing: [] })
        const created = await service.issue(LEARNER, "  Claude ")

        expect(created.secret).toMatch(/^scmcp_/u)
        expect(em.save).toHaveBeenCalledWith(
            McpTokenEntity,
            expect.objectContaining({
                learnerId: LEARNER,
                name: "Claude",
                tokenDigest: mcpTokenDigest(created.secret),
            }),
        )

        const full = await build({ existing: [makeToken(), makeToken()] })
        await expect(full.service.issue(LEARNER, "Another")).rejects.toMatchObject({ code: McpErrorCode.TokenLimit })
        await expect(service.issue(LEARNER, "   ")).rejects.toMatchObject({
            code: McpErrorCode.TokenNameInvalid,
        })
    })

    it("revokes only the token of the learner who asks", async () => {
        const present = await build({ affected: 1 })
        const absent = await build({ affected: 0 })

        expect(await present.service.revoke(LEARNER, "t1")).toBe("t1")
        expect(present.em.update).toHaveBeenCalledWith(
            McpTokenEntity,
            expect.objectContaining({ tokenId: "t1", learnerId: LEARNER }),
            { revokedAt: new Date(NOW) },
        )
        await expect(absent.service.revoke("someone-else", "t1")).rejects.toMatchObject({
            code: McpErrorCode.TokenNotFound,
        })
    })
})
