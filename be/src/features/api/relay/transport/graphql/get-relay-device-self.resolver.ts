import { Query, Resolver } from "@nestjs/graphql"
import type { QueryBus } from "@nestjs/cqrs"
import { Credential, CurrentCredential, type CredentialPrincipal } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { RateBucket, RateLimit, RateTier } from "@modules/platform/http-security"
import { GetRelayDeviceSelfQuery } from "../../application/get-relay-device-self.query"
import { RelayDeviceSelfType } from "./dto/relay-device-self.type"
import { toGetRelayDeviceSelfParams, toRelayDeviceSelfType } from "./relay-device.mapper"

@Resolver()
/**
 * GraphQL door of relayDeviceSelf for a paired device (bearer device token). A service that does not hold the devices passes the token on
 * to learn whose it is; the door takes no argument, so it can only answer for the token presented, and refuses a revoked one at once.
 */
export class GetRelayDeviceSelfResolver {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** The device and the learner of the presented token. */
    @RateLimit(RateTier.Default, RateBucket.Forwarded)
    @Query(() => RelayDeviceSelfType, { name: "relayDeviceSelf" })
    @Credential({ kind: "tool-token" })
    async relayDeviceSelf(@CurrentCredential() credential: CredentialPrincipal): Promise<RelayDeviceSelfType> {
        const result = await this.queryBus.execute(new GetRelayDeviceSelfQuery(toGetRelayDeviceSelfParams(credential)))
        return toRelayDeviceSelfType(result)
    }
}
