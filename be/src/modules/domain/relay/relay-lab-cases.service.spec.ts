import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import {
    LEARNING_API_GATEWAY,
    LearningApiError,
    LearningApiErrorCode,
    type LearningApiGateway,
} from "@modules/integrations/learning-api"
import { RelayLabCasesService } from "./relay-lab-cases.service"

const build = async () => {
    const learningApi = mock<LearningApiGateway>()
    const moduleRef = await Test.createTestingModule({
        providers: [RelayLabCasesService, { provide: LEARNING_API_GATEWAY, useValue: learningApi }],
    }).compile()
    return { cases: moduleRef.get(RelayLabCasesService), learningApi }
}

describe("RelayLabCasesService", () => {
    it.each([
        [["green", "green"], true],
        [["green", "red"], false],
        [["green", "locked"], false],
        [[], false],
    ])("reads %j as all green: %s", async (statuses, expected) => {
        const { cases, learningApi } = await build()
        learningApi.courseCaseStatuses.mockResolvedValue(statuses)

        await expect(cases.allGreen("signed-token", "saga")).resolves.toBe(expected)

        expect(learningApi.courseCaseStatuses).toHaveBeenCalledWith("signed-token", "saga")
    })

    it("says try again, never not green, when learning-api is away", async () => {
        const { cases, learningApi } = await build()
        learningApi.courseCaseStatuses.mockRejectedValue(
            new LearningApiError({ code: LearningApiErrorCode.Unavailable }),
        )

        await expect(cases.allGreen("signed-token", "saga")).rejects.toThrow(LearningApiErrorCode.Unavailable)
    })
})
