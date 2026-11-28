import { Command } from "@nestjs/cqrs"
import type { CoursePredicted } from "@modules/domain/course"
import type { ExecuteParams } from "@modules/platform/cqrs"
import type { PredictCourseCaseRequest } from "./course.contracts"

/** Stores what the signed-in learner predicted for one case before its first run, or that they skipped the question. */
export class PredictCourseCaseCommand extends Command<CoursePredicted> {
    constructor(readonly params: ExecuteParams<PredictCourseCaseRequest>) {
        super()
    }
}
