import { Module } from "@nestjs/common"
import { CourseApiModule } from "../../course.module"
import { GetCourseCaseTraceResolver } from "./get-course-case-trace.resolver"
import { GetCourseConceptGraphResolver } from "./get-course-concept-graph.resolver"
import { GetCourseCasesResolver } from "./get-course-cases.resolver"
import { GetCourseResolver } from "./get-course.resolver"
import { GetCoursesResolver } from "./get-courses.resolver"
import { GetCourseLessonResolver } from "./get-course-lesson.resolver"
import { GetCoursePredictionsResolver } from "./get-course-predictions.resolver"
import { OpenCourseHintResolver } from "./open-course-hint.resolver"
import { OpenCourseSolutionResolver } from "./open-course-solution.resolver"
import { PredictCourseCaseResolver } from "./predict-course-case.resolver"
import { RelayLabCaseResolver } from "./relay-lab-case.resolver"
import { RelayLabRungResolver } from "./relay-lab-rung.resolver"
import { ConfigurableModuleClass } from "./course-graphql.module-definition"

@Module({
    imports: [CourseApiModule.register({})],
    providers: [
        GetCourseLessonResolver,
        GetCoursesResolver,
        GetCourseConceptGraphResolver,
        GetCourseCaseTraceResolver,
        GetCourseResolver,
        GetCourseCasesResolver,
        GetCoursePredictionsResolver,
        PredictCourseCaseResolver,
        OpenCourseHintResolver,
        OpenCourseSolutionResolver,
        RelayLabCaseResolver,
        RelayLabRungResolver,
    ],
})
/** The GraphQL transport of the course feature: the catalog and its concept graph, the lab of a lesson, the learner's cases, the prediction, hint and solution doors, the case upload doors and the rung doors of a paired device. */
export class CourseGraphqlModule extends ConfigurableModuleClass {}
