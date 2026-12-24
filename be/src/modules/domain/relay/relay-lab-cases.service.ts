import { Injectable } from "@nestjs/common"
import { InjectLearningApiGateway, type LearningApiGateway } from "@modules/integrations/learning-api"
import type { RelayLabCasesPort } from "./relay-lab-cases.port"

const GREEN = "green"

@Injectable()
/** The cases of a lab, read from learning-api, the service that judges them, with the learner's own access token. */
export class RelayLabCasesService implements RelayLabCasesPort {
    constructor(@InjectLearningApiGateway() private readonly learningApi: LearningApiGateway) {}

    /** True when the lab has cases and each of them is green for this learner now. */
    async allGreen(accessToken: string, lessonId: string): Promise<boolean> {
        const statuses = await this.learningApi.courseCaseStatuses(accessToken, lessonId)
        return statuses.length > 0 && statuses.every((status) => status === GREEN)
    }
}
