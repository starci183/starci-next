import { QueryHandler } from "@nestjs/cqrs"
import { ProjectStarterKitService, type ProjectKitView } from "@modules/domain/project"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetProjectKitQuery } from "./get-project-kit.query"

@QueryHandler(GetProjectKitQuery)
/** Answers the starter kit of a learner project to the learner's paired device. */
export class GetProjectKitHandler extends ICQRSHandler<GetProjectKitQuery, ProjectKitView> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly kit: ProjectStarterKitService,
    ) {
        super(logger)
    }

    protected override process(query: GetProjectKitQuery): Promise<ProjectKitView> {
        return this.kit.read(query.params.request.device.learnerId)
    }
}
