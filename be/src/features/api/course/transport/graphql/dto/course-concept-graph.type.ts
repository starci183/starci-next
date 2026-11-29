import { Field, ObjectType } from "@nestjs/graphql"
import { CourseTextType } from "./course-lesson.type"

@ObjectType()
/** One cluster (layer) of the Essentials concept graph, in drawing order. */
export class CourseConceptClusterType {
    /** The cluster id, a slug. */
    @Field(() => String)
    id!: string

    /** The cluster name: Vietnamese, and English when the graph words one (null until then). */
    @Field(() => CourseTextType)
    name!: CourseTextType

    /** Whether the lessons of the cluster are open without Premium (the record's `free`; absent reads as false, Premium). */
    @Field(() => Boolean)
    free!: boolean
}

@ObjectType()
/** One bubble of the Essentials concept graph, in teaching order. */
export class CourseConceptNodeType {
    /** The concept id, a slug: the `concept` a course lesson names. */
    @Field(() => String)
    id!: string

    /** The English term developers use. */
    @Field(() => String)
    term!: string

    /** The kind of bubble as the graph words it: concept, pattern, trade-off or keyword. */
    @Field(() => String)
    kind!: string

    /** The id of the cluster it stands in. */
    @Field(() => String)
    clusterId!: string

    /** The one sentence of what the concept does, in Vietnamese (the graph's `oneLine`), or null when the graph words none. */
    @Field(() => String, { nullable: true })
    summary!: string | null

    /** The ids of the bubbles it builds on, each standing before it in `nodes`. */
    @Field(() => [String])
    requires!: ReadonlyArray<string>

    /** The lesson that teaches it, or null when the graph names none yet. */
    @Field(() => String, { nullable: true })
    lessonId!: string | null

    /** The live course whose lessons hold that lesson, or null when no live course names it. */
    @Field(() => String, { nullable: true })
    courseId!: string | null

    /** Whether a lab record of that lesson is live (the catalog's `available`); false without a lesson. */
    @Field(() => Boolean)
    available!: boolean
}

@ObjectType()
/** The Essentials concept graph: the clusters and the bubbles the catalog draws as a roadmap. */
export class CourseConceptGraphType {
    /** The clusters in drawing order. */
    @Field(() => [CourseConceptClusterType])
    clusters!: ReadonlyArray<CourseConceptClusterType>

    /** The bubbles in teaching order: every `requires` stands before its bubble. */
    @Field(() => [CourseConceptNodeType])
    nodes!: ReadonlyArray<CourseConceptNodeType>
}
