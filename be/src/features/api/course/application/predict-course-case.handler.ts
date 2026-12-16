import { CommandHandler } from "@nestjs/cqrs"
import { CourseRungService, type CoursePredicted } from "@modules/domain/course"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { PredictCourseCaseCommand } from "./predict-course-case.command"

@CommandHandler(PredictCourseCaseCommand)
/** Stores the learner's prediction of an open case that has not run yet; asking again keeps the first answer. */
export class PredictCourseCaseHandler extends ICQRSHandler<PredictCourseCaseCommand, CoursePredicted> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly rungs: CourseRungService,
    ) {
        super(logger)
    }

    protected override process(command: PredictCourseCaseCommand): Promise<CoursePredicted> {
        return this.rungs.predictCase({
            learnerId: command.params.principal.id,
            lessonId: command.params.request.lessonId,
            caseId: command.params.request.caseId,
            optionId: command.params.request.optionId,
        })
    }
}
