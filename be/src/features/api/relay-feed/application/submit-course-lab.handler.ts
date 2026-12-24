import { CommandHandler } from "@nestjs/cqrs"
import { RelayLabService, type CourseLabSubmitted } from "@modules/domain/relay"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { SubmitCourseLabCommand } from "./submit-course-lab.command"

@CommandHandler(SubmitCourseLabCommand)
/** Stores a submission and pushes its grading manifest (hidden files, random order, nonce) to the learner's online device. */
export class SubmitCourseLabHandler extends ICQRSHandler<SubmitCourseLabCommand, CourseLabSubmitted> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly lab: RelayLabService,
    ) {
        super(logger)
    }

    protected override process(command: SubmitCourseLabCommand): Promise<CourseLabSubmitted> {
        return this.lab.submit(
            { learnerId: command.params.principal.id, accessToken: command.params.request.accessToken },
            command.params.request.courseId,
            command.params.request.lessonId,
            {
                hintsOpened: command.params.request.hintsOpened,
                timeSpentMs: command.params.request.timeSpentMs,
            },
        )
    }
}
