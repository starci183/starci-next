import { QueryHandler } from "@nestjs/cqrs"
import { HarnessViewerService, type HarnessDoctorView } from "@modules/domain/harness"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetHarnessDoctorQuery } from "./get-harness-doctor.query"

@QueryHandler(GetHarnessDoctorQuery)
/** Reads the doctor probes of one tool with the newest result of each. */
export class GetHarnessDoctorHandler extends ICQRSHandler<GetHarnessDoctorQuery, HarnessDoctorView> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly viewer: HarnessViewerService,
    ) {
        super(logger)
    }

    protected override process(query: GetHarnessDoctorQuery): Promise<HarnessDoctorView> {
        return this.viewer.doctor(
            query.params.principal.id,
            query.params.request.tool,
            query.params.request.locale,
        )
    }
}
