import { Field, InputType } from "@nestjs/graphql"
import { IsString, MaxLength } from "class-validator"

@InputType()
/** The emailed reset link the page was opened with. */
export class ResetLinkInput {
    /** The token the link carries. */
    @Field(() => String)
    @IsString()
    @MaxLength(256)
    token!: string
}
