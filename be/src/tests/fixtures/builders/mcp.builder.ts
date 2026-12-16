import { createHash } from "node:crypto"
import { fakeIds } from "@starci/jest-preset"
import type { EntityManager } from "typeorm"
import { persistDemoTopic } from "./lesson.builder"

/** Inputs to seed the MCP companion e2e fixture. */
export interface McpCompanionSeedInput {
    readonly lessonId: string
    readonly commit: string
    readonly content: unknown
    readonly freeLearnerId: string
    readonly premiumLearnerId: string
    readonly freeSecret: string
    readonly premiumSecret: string
    readonly revokedSecret: string
}

const tokenIds = fakeIds("mcp-token")

/** Generates a deterministic MCP personal access token secret for tests. */
export const createWorldMcpTokenSecret = (): string =>
    `scmcp_${createHash("sha256").update(tokenIds.next()).digest("base64url")}`

const digestMcpToken = (secret: string): string => createHash("sha256").update(secret).digest("hex")

const insertMcpLesson = async (
    manager: EntityManager,
    input: McpCompanionSeedInput,
    now: Date,
): Promise<void> => {
    await manager
        .createQueryBuilder()
        .insert()
        .into("lesson_versions")
        .values({
            lesson_id: input.lessonId,
            version: input.commit,
            content_hash: "0".repeat(64),
            status: "published",
            category: "backend",
            difficulty: "intermediate",
            minutes_read: 30,
            implementation: "typescript",
            sort_index: 2,
            titles: { vi: "Outbox", en: "Outbox" },
            descriptions: { vi: "d", en: "d" },
            source_hashes: {},
            content: input.content,
            imported_at: now,
            lesson_group: "backend",
            topic: "demo-topic",
            source_key: null,
        })
        .orIgnore()
        .execute()
}

const insertMcpTokens = async (
    manager: EntityManager,
    input: McpCompanionSeedInput,
    now: Date,
): Promise<void> => {
    await manager
        .createQueryBuilder()
        .insert()
        .into("mcp_access_tokens")
        .values([
            {
                learner_id: input.freeLearnerId,
                name: "e2e",
                token_digest: digestMcpToken(input.freeSecret),
                hint: input.freeSecret.slice(-4),
                created_at: now,
            },
            {
                learner_id: input.premiumLearnerId,
                name: "e2e",
                token_digest: digestMcpToken(input.premiumSecret),
                hint: input.premiumSecret.slice(-4),
                created_at: now,
            },
            {
                learner_id: input.freeLearnerId,
                name: "old",
                token_digest: digestMcpToken(input.revokedSecret),
                hint: "xxxx",
                created_at: now,
                revoked_at: now,
            },
        ])
        .execute()
}

/** Seeds the lesson, entitlement, MCP tokens, and opener answer for the MCP companion e2e spec. */
export const seedMcpCompanionFixture = async (
    manager: EntityManager | undefined,
    input: McpCompanionSeedInput,
): Promise<void> => {
    if (manager === undefined) return
    const now = new Date("2026-01-01T00:00:00.000Z")
    await persistDemoTopic(manager)
    await insertMcpLesson(manager, input, now)
    await manager
        .createQueryBuilder()
        .insert()
        .into("entitlements")
        .values({
            learner_id: input.premiumLearnerId,
            premium_until: new Date("2099-01-01T00:00:00.000Z"),
            updated_at: now,
        })
        .execute()
    await insertMcpTokens(manager, input, now)
    await manager
        .createQueryBuilder()
        .insert()
        .into("lesson_attempts")
        .values({
            learner_id: input.premiumLearnerId,
            lesson_id: input.lessonId,
            lesson_version: input.commit,
            activity_id: "opener.q1",
            revision: 1,
            kind: "choice",
            phase: "explain",
            locale: "vi",
            is_diagnostic: false,
            answer: {},
            status: "graded",
            result: { correct: true },
            submitted_at: now,
            graded_at: now,
            updated_at: now,
        })
        .execute()
}
