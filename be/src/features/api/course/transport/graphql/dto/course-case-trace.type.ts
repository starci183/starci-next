import { Field, Float, Int, ObjectType } from "@nestjs/graphql"

@ObjectType()
/** One event of a red run's timeline. */
export class CourseCaseTraceEventType {
    /** Milliseconds after the first event of the scenario. */
    @Field(() => Int)
    atMs!: number

    /** The service that logged it, or `frontend` (the user), `lab` (a switch turned on) or `check` (the broken condition). */
    @Field(() => String)
    service!: string

    /** request, response, chaos or db. */
    @Field(() => String)
    kind!: string

    /** What happened, in the lab's words. */
    @Field(() => String)
    text!: string

    /** The money of the step in dong, or null. */
    @Field(() => Float, { nullable: true })
    amount!: number | null

    /** The HTTP status of the step (0: no response came back), or null. */
    @Field(() => Int, { nullable: true })
    status!: number | null

    /** Whether the case's condition broke on this line. */
    @Field(() => Boolean)
    failed!: boolean
}

@ObjectType()
/** The timeline of the newest red run of one case. */
export class CourseCaseTraceType {
    /** The case id. */
    @Field(() => String)
    caseId!: string

    /** When the run ran on the machine, ISO 8601: the page draws the timeline only while it is the case's newest run. */
    @Field(() => String)
    ranAt!: string

    /** The events in time order. */
    @Field(() => [CourseCaseTraceEventType])
    events!: ReadonlyArray<CourseCaseTraceEventType>
}
