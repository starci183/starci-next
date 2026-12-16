import { Body, Controller, Headers, HttpCode, HttpStatus, Param, Post } from "@nestjs/common"
import { Public, PublicReason } from "@modules/domain/identity"
import { ProjectProbeSinkService } from "@modules/domain/project"
import { RateBucket, RateLimit, RateTier } from "@modules/platform/http-security"

/** The acknowledgement returned when a probe event is delivered. */
export const PROVIDER_ACK = { received: true } as const

@Controller("probe-sink")
/**
 * POST /probe-sink/:id, where a learner's app delivers the event of a write a server probe made (the outbox concept). The id is the
 * capability: random per flow run, open only while that run waits, and closed afterwards.
 */
export class ProbeSinkWebhook {
    constructor(private readonly sinks: ProjectProbeSinkService) {}

    /** Keeps the event for the waiting probe. */
    @Post(":id")
    @HttpCode(HttpStatus.ACCEPTED)
    @Public({ reason: PublicReason.SignedWebhook })
    @RateLimit(RateTier.Strict, RateBucket.Webhook)
    receive(
        @Param("id") id: string,
        @Headers() headers: Readonly<Record<string, string | undefined>>,
        @Body() body: string,
    ): typeof PROVIDER_ACK {
        this.sinks.deliver(id, headers, body)
        return PROVIDER_ACK
    }
}
