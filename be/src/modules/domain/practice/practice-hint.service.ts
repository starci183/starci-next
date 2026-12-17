import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, advisoryXactLock } from "@modules/platform/database"
import { PracticeError, PracticeErrorCode } from "./errors/practice.error"
import { PracticeHintRevealEntity } from "./persistence/entities/practice-hint-reveal.entity"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import type { PracticeHintParams, PracticeHintText } from "./practice.contracts"

/** The maximum number of hint steps on one problem. */
const HINT_STEPS_MAX = 3

@Injectable()
/**
 * The hint ladder: three steps the teacher wrote for each problem, opened one after another and remembered per learner. The AI
 * never writes the hints and never writes code; the text comes from the problem version.
 */
export class PracticeHintService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /**
     * Opens one step of the ladder and answers its text. A step opens only after the step before it (step 1 is always open);
     * asking for an open step again answers it again.
     */
    async reveal(params: PracticeHintParams): Promise<PracticeHintText> {
        const { learnerId, slug, step, locale } = params
        const problem = await this.entityManager.findOne(PracticeProblemVersionEntity, {
            where: { problemId: slug, status: "published" },
        })
        if (problem === null) throw new PracticeError({ code: PracticeErrorCode.ProblemNotFound })
        const hint = problem.content[locale].hints.find((candidate) => candidate.step === step)
        if (hint === undefined) throw new PracticeError({ code: PracticeErrorCode.HintOutOfOrder })
        const now = this.clock.now()
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, learnerId)
            const reveals = await manager.find(PracticeHintRevealEntity, {
                where: { learnerId, problemId: slug },
                select: { step: true },
                take: HINT_STEPS_MAX,
            })
            const highest = reveals.reduce((max, row) => Math.max(max, row.step), 0)
            if (step > highest + 1) throw new PracticeError({ code: PracticeErrorCode.HintOutOfOrder })
            await manager
                .createQueryBuilder(PracticeHintRevealEntity, "r")
                .insert()
                .values({ learnerId, problemId: slug, step, revealedAt: now })
                .orIgnore()
                .execute()
        })
        return hint
    }
}
