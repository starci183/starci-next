import { Field, ID, ObjectType } from "@nestjs/graphql"

@ObjectType()
/** The device a token proves and the learner who paired it, and nothing more about either. */
export class RelayDeviceSelfType {
    /** The device id. */
    @Field(() => ID)
    deviceId!: string

    /** The id of the learner the device acts for. */
    @Field(() => ID)
    learnerId!: string
}
