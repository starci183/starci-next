import { Field, Int, ObjectType } from "@nestjs/graphql"

@ObjectType()
/** How many devices the learner may pair, as the pairing door enforces it. */
export class RelayDeviceAllowanceType {
    /** The devices the learner's plan holds at once. */
    @Field(() => Int)
    deviceLimit!: number

    /** The devices Premium holds at once. */
    @Field(() => Int)
    premiumDeviceLimit!: number
}
