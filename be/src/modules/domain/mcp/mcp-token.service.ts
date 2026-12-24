import { Injectable } from "@nestjs/common"
import { IsNull, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { McpError, McpErrorCode } from "./errors/mcp.error"
import { InjectMcpDisabledAccounts, type McpDisabledAccountsPort } from "./mcp-disabled-accounts.port"
import { InjectMcpOptions } from "./mcp.decorators"
import type { McpOptions } from "./mcp.options"
import type { McpTokenIssued, McpTokenView } from "./mcp.contracts"
import { bearerTokenOf, mcpTokenDigest, mcpTokenHint, mcpTokenNameOf, mcpTokenSecret } from "./mcp-token.policy"
import { McpTokenEntity } from "./persistence/entities/mcp-token.entity"

/** Optional HTTP `Authorization` header value. */
export type OptionalAuthorizationHeader = string | undefined

const viewOf = (row: McpTokenEntity): McpTokenView => ({
    id: row.tokenId,
    name: row.name,
    hint: row.hint,
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt === null ? null : row.lastUsedAt.toISOString(),
})

@Injectable()
/**
 * The personal access tokens of a learner's AI client: created on the web once (the secret is shown once and kept only as a
 * digest), listed, revoked, and proved on every call of the MCP endpoint, which then acts as exactly that learner.
 */
export class McpTokenService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectMcpOptions() private readonly options: McpOptions,
        @InjectMcpDisabledAccounts() private readonly disabled: McpDisabledAccountsPort,
    ) {}

    /** Creates a token for the learner within the limit; the secret comes back once. */
    async issue(learnerId: string, name: string): Promise<McpTokenIssued> {
        const clean = mcpTokenNameOf(name)
        if (clean === null) throw new McpError({ code: McpErrorCode.TokenNameInvalid })
        if ((await this.list(learnerId)).length >= this.options.tokenLimit) {
            throw new McpError({ code: McpErrorCode.TokenLimit })
        }
        const secret = mcpTokenSecret()
        const row = await this.entityManager.save(
            McpTokenEntity,
            this.entityManager.create(McpTokenEntity, {
                learnerId,
                name: clean,
                tokenDigest: mcpTokenDigest(secret),
                hint: mcpTokenHint(secret),
                createdAt: this.clock.now(),
                lastUsedAt: null,
                revokedAt: null,
            }),
        )
        return { ...viewOf(row), secret }
    }

    /** The learner's working tokens, newest first. */
    async list(learnerId: string): Promise<ReadonlyArray<McpTokenView>> {
        const rows = await this.entityManager.find(McpTokenEntity, {
            where: { learnerId, revokedAt: IsNull() },
            order: { createdAt: "DESC", tokenId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        return rows.map((row) => viewOf(row))
    }

    /** Revokes one of the learner's tokens at once; a foreign or unknown id is not found. */
    async revoke(learnerId: string, tokenId: string): Promise<string> {
        const result = await this.entityManager.update(
            McpTokenEntity,
            { tokenId, learnerId, revokedAt: IsNull() },
            { revokedAt: this.clock.now() },
        )
        if ((result.affected ?? 0) === 0) throw new McpError({ code: McpErrorCode.TokenNotFound })
        return tokenId
    }

    /**
     * The learner an `Authorization` header proves, touching the token's last use; anything else is MCP_TOKEN_INVALID,
     * a token of a disabled account too: it works again when the account does, unless it was revoked.
     */
    async authenticate(authorization: OptionalAuthorizationHeader): Promise<string> {
        const secret = bearerTokenOf(authorization)
        if (secret === null) throw new McpError({ code: McpErrorCode.TokenInvalid })
        const digest = mcpTokenDigest(secret)
        const token = await this.entityManager.findOne(McpTokenEntity, {
            select: { tokenId: true, learnerId: true },
            where: { tokenDigest: digest, revokedAt: IsNull() },
        })
        if (token === null || (await this.disabled.getIsDisabled(token.learnerId)))
            throw new McpError({ code: McpErrorCode.TokenInvalid })
        await this.entityManager.update(
            McpTokenEntity,
            { tokenId: token.tokenId, revokedAt: IsNull() },
            { lastUsedAt: this.clock.now() },
        )
        return token.learnerId
    }
}
