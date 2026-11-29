import { Module } from "@nestjs/common"
import { GetCourseCaseTraceHandler } from "./application/get-course-case-trace.handler"
import { GetCourseConceptGraphHandler } from "./application/get-course-concept-graph.handler"
import { GetCourseCasesHandler } from "./application/get-course-cases.handler"
import { GetCourseHandler } from "./application/get-course.handler"
import { GetCoursesHandler } from "./application/get-courses.handler"
import { GetCourseLessonHandler } from "./application/get-course-lesson.handler"
import { GetCourseRungHandler } from "./application/get-course-rung.handler"
import { GetCoursePredictionsHandler } from "./application/get-course-predictions.handler"
import { OpenCourseHintHandler } from "./application/open-course-hint.handler"
import { OpenCourseSolutionHandler } from "./application/open-course-solution.handler"
import { PredictCourseCaseHandler } from "./application/predict-course-case.handler"
import { ResetCourseRungHandler } from "./application/reset-course-rung.handler"
import { UploadCourseCaseHandler } from "./application/upload-course-case.handler"
import { ConfigurableModuleClass } from "./course.module-definition"

@Module({
    providers: [
        GetCourseLessonHandler,
        GetCoursesHandler,
        GetCourseConceptGraphHandler,
        GetCourseCaseTraceHandler,
        GetCourseHandler,
        GetCourseCasesHandler,
        GetCoursePredictionsHandler,
        PredictCourseCaseHandler,
        OpenCourseHintHandler,
        OpenCourseSolutionHandler,
        UploadCourseCaseHandler,
        GetCourseRungHandler,
        ResetCourseRungHandler,
    ],
})
/** Application handlers of the course feature: the catalog and its concept graph, the lab of a lesson, the learner's cases, the predictions, hints and solutions they open, the case events a paired device uploads and the ladder rungs it fetches one at a time. */
export class CourseApiModule extends ConfigurableModuleClass {}
