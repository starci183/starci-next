import type { DynamicModule } from "@nestjs/common"
import { NOTIFICATION_ERROR_KINDS, NOTIFICATION_MESSAGES, NotificationModule } from "@modules/domain/notification"
import { STREAK_ERROR_KINDS, STREAK_MESSAGES, StreakModule } from "@modules/domain/streak"
import { LearnerEntitlementsProjectionModule } from "@modules/projections/learner-entitlements"
import { RelayResultsProjectionModule } from "@modules/projections/relay-results"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { DisabledAccountsProjectionModule } from "@modules/projections/disabled-accounts"

/** The learning domain capabilities required by learning-worker's reactors and background jobs. */
export const learningModules = (): Array<DynamicModule> => [
    DisabledAccountsProjectionModule.register({ isGlobal: true, database: "core" }),
    LearnerEntitlementsProjectionModule.register({ isGlobal: true }),
    RelayResultsProjectionModule.register({ isGlobal: true }),
    NotificationModule.register({ isGlobal: true }),
    StreakModule.register({ isGlobal: true }),
]

/** The error kind tables of learning-worker's learning area. */
export const learningAreaErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    NOTIFICATION_ERROR_KINDS,
    STREAK_ERROR_KINDS,
]

/** The message bundles of learning-worker's learning area. */
export const learningAreaMessages: ReadonlyArray<MessageBundle> = [NOTIFICATION_MESSAGES, STREAK_MESSAGES]
