import { Field, InputType } from "@nestjs/graphql"
import { ArrayMaxSize, IsArray, IsUUID } from "class-validator"

@InputType()
/** The reviewer accounts whose names the teacher asks for. */
export class ReviewerNamesInput {
    /** The reviewers' provider subjects. */
    @Field(() => [String])
    @IsArray()
    @ArrayMaxSize(500)
    @IsUUID("all", { each: true })
    accountIds!: Array<string>
}
