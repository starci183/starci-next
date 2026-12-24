import { Query, Resolver } from "@nestjs/graphql"
import type { QueryBus } from "@nestjs/cqrs"
import { CurrentPrincipal, type IdentityPrincipal } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { GetRelayDeviceAllowanceQuery } from "../../application/get-relay-device-allowance.query"
import { toGetRelayDeviceAllowanceParams, toRelayDeviceAllowanceType } from "./relay-device.mapper"
import { RelayDeviceAllowanceType } from "./dto/relay-device-allowance.type"

@Resolver()
/** GraphQL door of relayDeviceAllowance for the signed-in learner. */
export class GetRelayDeviceAllowanceResolver {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Reads how many devices the caller's plan holds, and how many Premium holds. */
    @Query(() => RelayDeviceAllowanceType, { name: "relayDeviceAllowance" })
    async relayDeviceAllowance(@CurrentPrincipal() identity: IdentityPrincipal): Promise<RelayDeviceAllowanceType> {
        const result = await this.queryBus.execute(
            new GetRelayDeviceAllowanceQuery(toGetRelayDeviceAllowanceParams(identity)),
        )
        return toRelayDeviceAllowanceType(result)
    }
}
