import { Field, ObjectType } from "@nestjs/graphql"
import { AvatarLimitsType } from "./avatar-limits.type"
import { ProfileGoalType } from "./profile-goal.type"

@ObjectType()
/** The profile of a learner. */
export class ProfileType {
    /** The name the learner chose, or null while the name of their account shows. */
    @Field(() => String, { nullable: true })
    displayName!: string | null

    /** A short-lived address of the avatar, or null. */
    @Field(() => String, { nullable: true })
    avatarUrl!: string | null

    /** When the avatar was set, or null. */
    @Field(() => String, { nullable: true })
    avatarUpdatedAt!: string | null

    /** Always null: the goal path belongs to learning-api (`outcomePaths.activePathId`). Kept for pages opened before the web stopped asking. */
    @Field(() => ProfileGoalType, {
        nullable: true,
        deprecationReason: "Always null: read outcomePaths.activePathId from learning-api",
    })
    goal!: ProfileGoalType | null

    /** The limits an avatar upload is held to. */
    @Field(() => AvatarLimitsType)
    limits!: AvatarLimitsType
}
