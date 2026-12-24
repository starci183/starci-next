import { CourseCaseMarkEntity } from "./course-case-mark.entity"
import { CourseCaseRunEntity } from "./course-case-run.entity"
import { CourseCaseTraceEntity } from "./course-case-trace.entity"
import { CourseConceptGraphEntity } from "./course-concept-graph.entity"
import { CourseCourseEntity } from "./course-course.entity"
import { CourseLabAnnouncementEntity } from "./course-lab-announcement.entity"
import { CourseLabEntity } from "./course-lab.entity"
import { CourseLabFileEntity } from "./course-lab-file.entity"

export {
    CourseCaseMarkEntity,
    CourseCaseRunEntity,
    CourseCaseTraceEntity,
    CourseConceptGraphEntity,
    CourseCourseEntity,
    CourseLabAnnouncementEntity,
    CourseLabEntity,
    CourseLabFileEntity,
}

/** The entities of the course capability, named in CORE_ENTITIES of platform/database/entities.ts. */
export const courseEntities: ReadonlyArray<new () => object> = [
    CourseLabEntity,
    CourseLabFileEntity,
    CourseLabAnnouncementEntity,
    CourseCourseEntity,
    CourseConceptGraphEntity,
    CourseCaseRunEntity,
    CourseCaseMarkEntity,
    CourseCaseTraceEntity,
]
