import { Injectable } from "@nestjs/common"
import { LessThan, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { PracticeError, PracticeErrorCode } from "./errors/practice.error"
import { PracticeProblemVersionEntity } from "./persistence/entities/practice-problem-version.entity"
import { PracticeSolutionRevealEntity } from "./persistence/entities/practice-solution-reveal.entity"
import { PracticeSubmissionEntity } from "./persistence/entities/practice-submission.entity"
import { solutionMarkdownOf } from "./practice-solution.policy"
import type { PracticeProblemParams, PracticeSolutionView } from "./practice.contracts"

@Injectable()
/**
 * The reference solution of a problem: a learner may reveal it at any time, once. The reveal is stored (the same learner and
 * problem keep their first instant) so that a problem whose solution was seen before its first Accepted stays out of the
 * experience a pattern grants; a reveal after the first Accepted changes nothing.
 */
export class PracticeSolutionService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Records the reveal (idempotent) and answers the solution in the locale with the standing of the reveal. */
    async reveal(params: PracticeProblemParams): Promise<PracticeSolutionView> {
        const { learnerId, slug, locale } = params
        const problem = await this.entityManager.findOne(PracticeProblemVersionEntity, {
            where: { problemId: slug, status: "published" },
        })
        if (problem === null) throw new PracticeError({ code: PracticeErrorCode.ProblemNotFound })
        await this.entityManager
            .createQueryBuilder(PracticeSolutionRevealEntity, "r")
            .insert()
            .values({ learnerId, problemId: slug, revealedAt: this.clock.now() })
            .orIgnore()
            .execute()
        const reveal = await this.entityManager.findOne(PracticeSolutionRevealEntity, {
            where: { learnerId, problemId: slug },
        })
        if (reveal === null) throw new PracticeError({ code: PracticeErrorCode.NotSaved })
        const earlierAccepted = await this.entityManager.count(PracticeSubmissionEntity, {
            where: {
                learnerId,
                problemId: slug,
                kind: "submit",
                verdict: "accepted",
                createdAt: LessThan(reveal.revealedAt),
            },
        })
        return {
            slug,
            solution: solutionMarkdownOf(problem.explanations, problem.solutions, locale),
            revealedAt: reveal.revealedAt,
            countedForExperience: earlierAccepted > 0,
        }
    }
}
