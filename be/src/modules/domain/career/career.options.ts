import type { Type } from "@nestjs/common"
import type { CareerPremiumSource } from "./career-premium.port"
import type { EssentialsAttemptSource, EssentialsLessonSource } from "./essentials-sources.port"
import type { ExperienceNotifier } from "./experience-notifier.port"
import type { ExperiencePracticeSource } from "./experience-practice.port"

/** Options of the career capability; every review setting falls back to its proposed default (Q-CA-3..8). */
export interface CareerOptions {
    /** Whether this capability is available app-wide. */
    readonly isGlobal?: boolean
    /** The entitlement source asked before an item is sent for review; required, so no app runs without the Premium gate. */
    readonly entitlement: Type<CareerPremiumSource>
    /** The source of the Essentials lessons an item is graded against; required, so no app grades against an empty lesson. */
    readonly lessons: Type<EssentialsLessonSource>
    /** The source of what a learner proved in a lesson; required, so no app takes "unknown" for "not proved". */
    readonly progress: Type<EssentialsAttemptSource>
    /** Working days a signer has from pending review; absent, 3. */
    readonly reviewWorkingDays?: number
    /** Working days after which a pending item is due soon; absent, 2. */
    readonly reminderWorkingDays?: number
    /** Returns after which the next resubmit goes to the teacher only; absent, 3. */
    readonly returnsBeforeTeacher?: number
    /** Calendar days the teacher has for such a resubmit; absent, 7. */
    readonly teacherHoldDays?: number
    /** Open items a reviewer holds at once unless the appointment names another number; absent, 30. */
    readonly reviewerCapacity?: number
    /** Verified items that open the hiring bridge; absent, 3. */
    readonly hiringMinVerified?: number
    /** The notifier of verified and returned items; absent, `SilentNotifierClient`, which sends nothing. */
    readonly notifier?: Type<ExperienceNotifier>
    /** The practice source of the claimed pattern experience; absent, `EmptyPracticeClient`, which has no problem to claim. */
    readonly practice?: Type<ExperiencePracticeSource>
    /** Whether the development seed of experience items may run; absent, false, so production refuses it. */
    readonly devSeed?: boolean
}
