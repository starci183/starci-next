import { Field, ObjectType } from "@nestjs/graphql"

@ObjectType()
/** One reviewer account and the name it is known by. */
export class ReviewerNameType {
    /** The reviewer's provider subject. */
    @Field(() => String)
    accountId!: string

    /** The name, or null when the profile holds none. */
    @Field(() => String, { nullable: true })
    displayName!: string | null
}
