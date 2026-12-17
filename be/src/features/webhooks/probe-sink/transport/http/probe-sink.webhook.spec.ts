import { mock } from "@starci/jest-preset"
import { HttpStatus } from "@nestjs/common"
import { ProjectProbeSinkService } from "@modules/domain/project"
import { RateBucket, RateTier } from "@modules/platform/http-security"
import { PROVIDER_ACK, ProbeSinkWebhook } from "./probe-sink.webhook"

describe("ProbeSinkWebhook", () => {
    describe("receive", () => {
        it("hands the headers and body of the delivery to the sink and acknowledges", () => {
            const sinks = mock<ProjectProbeSinkService>()
            sinks.deliver.mockReturnValue(true)
            const door = new ProbeSinkWebhook(sinks)

            expect(door.receive("sink-1", { "content-type": "application/json" }, '{"event":1}')).toEqual(PROVIDER_ACK)
            expect(sinks.deliver).toHaveBeenCalledWith("sink-1", { "content-type": "application/json" }, '{"event":1}')
        })

        it("answers 202 in the webhook window of the strict tier", () => {
            expect(Reflect.getMetadata("__httpCode__", ProbeSinkWebhook.prototype.receive)).toBe(HttpStatus.ACCEPTED)
            expect(Reflect.getMetadata("platform.http-security.rate-tier", ProbeSinkWebhook.prototype.receive)).toBe(
                RateTier.Strict,
            )
            expect(Reflect.getMetadata("platform.http-security.rate-bucket", ProbeSinkWebhook.prototype.receive)).toBe(
                RateBucket.Webhook,
            )
        })
    })
})
