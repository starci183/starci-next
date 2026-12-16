import { CommandHandler } from "@nestjs/cqrs"
import { CourseRungService } from "@modules/domain/course"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { UploadCourseCaseCommand } from "./upload-course-case.command"
import type { CourseCaseUpload } from "./upload-course-case.contracts"

@CommandHandler(UploadCourseCaseCommand)
/**
 * Stores one case event of a paired device.
 */
export class UploadCourseCaseHandler extends ICQRSHandler<UploadCourseCaseCommand, CourseCaseUpload> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly rungs: CourseRungService,
    ) {
        super(logger)
    }

    protected override process(command: UploadCourseCaseCommand): Promise<CourseCaseUpload> {
        return this.rungs.uploadFromInput(command.params.request)
    }
}
