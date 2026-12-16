import { CommandHandler } from "@nestjs/cqrs"
import { CourseRungService, type CourseRungFile } from "@modules/domain/course"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { ResetCourseRungCommand } from "./reset-course-rung.command"

@CommandHandler(ResetCourseRungCommand)
/**
 * The reset door of a paired device.
 */
export class ResetCourseRungHandler extends ICQRSHandler<ResetCourseRungCommand, CourseRungFile> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly rungs: CourseRungService,
    ) {
        super(logger)
    }

    protected override process(command: ResetCourseRungCommand): Promise<CourseRungFile> {
        return this.rungs.resetFromInput(command.params.request)
    }
}
