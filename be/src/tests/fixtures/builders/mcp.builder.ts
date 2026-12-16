import { createHash } from "node:crypto"
import { fakeIds } from "@starci/jest-preset"
import type { EntityManager } from "typeorm"
import { attemptEntities } from "@modules/domain/attempt"
import { entitlementEntities } from "@modules/domain/entitlement"
import { lessonEntities, type LessonContent } from "@modules/domain/lesson"
import { mcpEntities } from "@modules/domain/mcp"
import { entityOf, persistDemoTopic } from "./lesson.builder"

const LessonVersionEntity = entityOf(lessonEntities, "LessonVersionEntity")
const McpTokenEntity = entityOf(mcpEntities, "McpTokenEntity")
const EntitlementEntity = entityOf(entitlementEntities, "EntitlementEntity")
const LessonAttemptEntity = entityOf(attemptEntities, "LessonAttemptEntity")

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

const isLessonContent = (value: unknown): value is LessonContent =>
    typeof value === "object" && value !== null && "locales" in value && "workspace" in value && "files" in value

const insertMcpLesson = async (
    manager: EntityManager,
    input: McpCompanionSeedInput,
    now: Date,
): Promise<void> => {
    if (!isLessonContent(input.content)) return
    await manager
        .createQueryBuilder(LessonVersionEntity, "lesson_versions")
        .insert()
        .into(LessonVersionEntity)
        .values({
            lessonId: input.lessonId,
            version: input.commit,
            contentHash: "0".repeat(64),
            status: "published",
            category: "backend",
            difficulty: "intermediate",
            minutesRead: 30,
            implementation: "typescript",
            sortIndex: 2,
            titles: { vi: "Outbox", en: "Outbox" },
            descriptions: { vi: "d", en: "d" },
            sourceHashes: {},
            content: input.content,
            importedAt: now,
            group: "backend",
            topic: "demo-topic",
            sourceKey: null,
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
        .createQueryBuilder(McpTokenEntity, "mcp_access_tokens")
        .insert()
        .into(McpTokenEntity)
        .values([
            {
                learnerId: input.freeLearnerId,
                name: "e2e",
                tokenDigest: digestMcpToken(input.freeSecret),
                hint: input.freeSecret.slice(-4),
                createdAt: now,
            },
            {
                learnerId: input.premiumLearnerId,
                name: "e2e",
                tokenDigest: digestMcpToken(input.premiumSecret),
                hint: input.premiumSecret.slice(-4),
                createdAt: now,
            },
            {
                learnerId: input.freeLearnerId,
                name: "old",
                tokenDigest: digestMcpToken(input.revokedSecret),
                hint: "xxxx",
                createdAt: now,
                revokedAt: now,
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
        .createQueryBuilder(EntitlementEntity, "entitlements")
        .insert()
        .into(EntitlementEntity)
        .values({
            learnerId: input.premiumLearnerId,
            premiumUntil: new Date("2099-01-01T00:00:00.000Z"),
            updatedAt: now,
        })
        .execute()
    await insertMcpTokens(manager, input, now)
    await manager
        .createQueryBuilder(LessonAttemptEntity, "lesson_attempts")
        .insert()
        .into(LessonAttemptEntity)
        .values({
            learnerId: input.premiumLearnerId,
            lessonId: input.lessonId,
            lessonVersion: input.commit,
            activityId: "opener.q1",
            revision: 1,
            kind: "choice",
            phase: "explain",
            locale: "vi",
            isDiagnostic: false,
            answer: {
                optionId: null,
                text: null,
                actionIds: null,
                reachedStateId: null,
                debrief: null,
                files: null,
            },
            status: "graded",
            result: {
                isDiagnostic: false,
                correct: true,
                options: [],
                success: null,
                reachedStateId: null,
                criteria: [],
                score: 1,
                maxScore: 1,
            },
            submittedAt: now,
            gradedAt: now,
            updatedAt: now,
        })
        .execute()
}
