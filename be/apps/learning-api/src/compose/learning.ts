import type { DynamicModule } from "@nestjs/common"
import { ATTEMPT_ERROR_KINDS, ATTEMPT_MESSAGES, AiCoachClient, AttemptModule } from "@modules/domain/attempt"
import { COURSE_ERROR_KINDS, COURSE_MESSAGES, CourseModule } from "@modules/domain/course"
import { HARNESS_ERROR_KINDS, HARNESS_MESSAGES, HarnessModule } from "@modules/domain/harness"
import { HUB_MESSAGES, HubModule } from "@modules/domain/hub"
import { IncidentModule } from "@modules/domain/incident"
import { LESSON_ERROR_KINDS, LESSON_MESSAGES, LessonModule } from "@modules/domain/lesson"
import { MCP_ERROR_KINDS, MCP_MESSAGES, McpModule } from "@modules/domain/mcp"
import { NOTE_ERROR_KINDS, NoteModule } from "@modules/domain/note"
import { NOTIFICATION_ERROR_KINDS, NOTIFICATION_MESSAGES, NotificationModule } from "@modules/domain/notification"
import { PATH_ERROR_KINDS, PATH_MESSAGES, PathModule } from "@modules/domain/path"
import { PRACTICE_ERROR_KINDS, PRACTICE_MESSAGES, PracticeModule, StreakServiceClient } from "@modules/domain/practice"
import { ProgressModule } from "@modules/domain/progress"
import { REVIEW_ERROR_KINDS, REVIEW_MESSAGES, ReviewModule } from "@modules/domain/review"
import { STREAK_ERROR_KINDS, STREAK_MESSAGES, StreakModule } from "@modules/domain/streak"
import { JUDGE0_ERROR_KINDS, JUDGE0_MESSAGES, Judge0Module } from "@modules/integrations/judge0"
import { QDRANT_ERROR_KINDS, QDRANT_MESSAGES } from "@modules/integrations/qdrant"
import {
    LearnerEntitlementsProjection,
    LearnerEntitlementsProjectionModule,
} from "@modules/projections/learner-entitlements"
import { RelayResultsProjection } from "@modules/projections/relay-results"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { CoreDisabledAccountsProjection, CoreDisabledAccountsProjectionModule } from "@modules/projections/core-disabled-accounts"
import type { LearningApiOptions } from "../learning-api.options"

/**
 * The learning area: local learner entitlement projection, lessons, courses, MCP companion (Qdrant), attempts, practice over
 * Judge0, review, incidents, streak, paths, harness, hub, progress, notes, and notifications.
 */
export const learningModules = (options: LearningApiOptions): Array<DynamicModule> => [
    CoreDisabledAccountsProjectionModule.register({ isGlobal: true }),
    LearnerEntitlementsProjectionModule.register({ isGlobal: true }),
    LessonModule.register({ isGlobal: true }),
    CourseModule.register({ isGlobal: true }),
    McpModule.register({ isGlobal: true, ...options.mcp, disabledAccounts: CoreDisabledAccountsProjection }),
    StreakModule.register({ isGlobal: true }),
    PathModule.register({ isGlobal: true }),
    HarnessModule.register({ isGlobal: true, ...options.harness, relay: RelayResultsProjection }),
    HubModule.register({ isGlobal: true }),
    ProgressModule.register({ isGlobal: true, entitlement: LearnerEntitlementsProjection }),
    NotificationModule.register({ isGlobal: true }),
    NoteModule.register({ isGlobal: true }),
    PracticeModule.register({ isGlobal: true, ...options.practice, streak: StreakServiceClient }),
    ReviewModule.register({ isGlobal: true }),
    AttemptModule.register({
        isGlobal: true,
        dailyGradingLimit: options.attempt.dailyGradingLimit,
        coach: AiCoachClient,
        relayRuns: RelayResultsProjection,
    }),
    IncidentModule.register({ isGlobal: true, ...options.incident }),
    Judge0Module.register({ isGlobal: true, judge0: options.judge0 }),
]

/** The error kind tables of the learning area. */
export const learningAreaErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    LESSON_ERROR_KINDS,
    COURSE_ERROR_KINDS,
    MCP_ERROR_KINDS,
    QDRANT_ERROR_KINDS,
    ATTEMPT_ERROR_KINDS,
    REVIEW_ERROR_KINDS,
    STREAK_ERROR_KINDS,
    PATH_ERROR_KINDS,
    HARNESS_ERROR_KINDS,
    NOTIFICATION_ERROR_KINDS,
    NOTE_ERROR_KINDS,
    JUDGE0_ERROR_KINDS,
    PRACTICE_ERROR_KINDS,
]

/** The message bundles of the learning area. */
export const learningAreaMessages: ReadonlyArray<MessageBundle> = [
    LESSON_MESSAGES,
    COURSE_MESSAGES,
    MCP_MESSAGES,
    QDRANT_MESSAGES,
    ATTEMPT_MESSAGES,
    REVIEW_MESSAGES,
    STREAK_MESSAGES,
    PATH_MESSAGES,
    HARNESS_MESSAGES,
    HUB_MESSAGES,
    NOTIFICATION_MESSAGES,
    JUDGE0_MESSAGES,
    PRACTICE_MESSAGES,
]
