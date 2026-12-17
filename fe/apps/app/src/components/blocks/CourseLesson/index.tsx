"use client"

import { useCourseLab } from "@/hooks/courseLab"
import { useCourseLessonScreen } from "@/hooks/courseLesson"
import { CourseLessonBase } from "./component"
import type { CourseLessonTab } from "@/modules/types"

/** What the route hands the lesson block: the lesson and the `page` and `case` queries, all atoms. */
type CourseLessonProps = {
    readonly courseId: string
    readonly lessonId: string
    readonly page: string | undefined
    readonly caseId: string | undefined
}

type LabStage = "setup" | "work" | "submit"

const labStageOf = (page: CourseLessonTab): LabStage => {
    if (page === "happy" || page === "unhappy") return "work"
    if (page === "submit") return "submit"
    return "setup"
}

/** The connected lab lesson page: resolves the world in its hooks and hands them to the presentational block. */
export const CourseLesson = (props: CourseLessonProps) => {
    const screen = useCourseLessonScreen(props)
    const view = "items" in screen.props.slot ? screen.props.slot.items : screen.props.placeholder
    const stage = labStageOf(view.page)
    const lab = useCourseLab({
        courseId: view.courseId,
        lessonId: view.lessonId,
        stage,
        faulty: view.faulty,
        caseResult: stage === "work" ? view.caseResult : undefined,
        hintsOpened: view.hintsOpened,
        timeSpentMs: view.timeSpentMs,
    })
    return (
        <CourseLessonBase
            props={{ ...screen.props, lab: lab.props }}
            on={{ ...screen.on, lab: lab.on }}
        />
    )
}
