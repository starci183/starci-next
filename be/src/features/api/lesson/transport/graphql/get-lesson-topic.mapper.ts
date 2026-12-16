import type { IdentityPrincipal } from "@modules/domain/identity"
import type { LessonTopicView } from "@modules/domain/lesson"
import type { PublicExecuteParams } from "@modules/platform/cqrs"
import type { GetLessonTopicRequest } from "../../application/get-lesson-topic.contracts"
import type { LessonTopicInput } from "./dto/lesson-topic.input"
import type { LessonTopicType } from "./dto/lesson-topic.type"

/** Maps the topic input and the session to the message params. */
export const toGetLessonTopicParams = (
    _identity: IdentityPrincipal | undefined,
    input: LessonTopicInput,
): PublicExecuteParams<GetLessonTopicRequest> => ({
    request: { topic: input.topic, locale: input.locale },
})

/** Maps the topic page to its GraphQL type; the schema lists every field a learner may read. */
export const toLessonTopicType = (result: LessonTopicView): LessonTopicType => result
