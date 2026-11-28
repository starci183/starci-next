import { Field, ObjectType } from "@nestjs/graphql"

@ObjectType()
/** One option of a case's prediction question. */
export class CoursePredictOptionType {
    /** The option id. */
    @Field(() => String)
    id!: string

    /** The option in the asked language. */
    @Field(() => String)
    text!: string
}

@ObjectType()
/** The prediction of one case for the learner: its question, what they chose and, once the case ran, the real outcome. */
export class CoursePredictionType {
    /** The case id. */
    @Field(() => String)
    caseId!: string

    /** The question in the asked language. */
    @Field(() => String)
    question!: string

    /** The options in the order the lab gives them. */
    @Field(() => [CoursePredictOptionType])
    options!: ReadonlyArray<CoursePredictOptionType>

    /** The option the learner chose, or null before they chose or when they skipped. */
    @Field(() => String, { nullable: true })
    chosen!: string | null

    /** Whether the learner skipped the question. */
    @Field(() => Boolean)
    skipped!: boolean

    /** Whether the case ran: the outcome below is told from then on, never before. */
    @Field(() => Boolean)
    revealed!: boolean

    /** The option id of the real outcome; null until the case ran. */
    @Field(() => String, { nullable: true })
    answer!: string | null

    /** One sentence on why the code gave that outcome; null until the case ran. */
    @Field(() => String, { nullable: true })
    why!: string | null
}

@ObjectType()
/** The predictions of the cases of a lab that ask one, in the lab's order. */
export class CoursePredictionsType {
    /** One entry per case that asks a prediction. */
    @Field(() => [CoursePredictionType])
    predictions!: ReadonlyArray<CoursePredictionType>
}

@ObjectType()
/** The prediction the learner just stored. */
export class CoursePredictedType {
    /** The case id. */
    @Field(() => String)
    caseId!: string

    /** The option kept, or null when the learner skipped the question. */
    @Field(() => String, { nullable: true })
    chosen!: string | null
}
