import { Injectable, Optional } from "@nestjs/common"
import { CourseCaseService, CourseLabService } from "@modules/domain/course"
import type { LessonLocale } from "@modules/domain/lesson"
import type { McpLab } from "./mcp-lab.contracts"
import { labFailedCaseIdsOf, labInvariantsOf, labOf, labRunsOf, labScenariosOf } from "./mcp-lab.policy"
import type { McpInvariant, McpRun, McpScenario } from "./mcp.contracts"

@Injectable()
/**
 * The lab of a lesson for the learner's AI, read only through the services the lesson page reads, so their gate (Premium or a free
 * lesson) and their hint rules hold here too. An app that composes no course capability (the command line) has no labs.
 */
export class McpLabService {
    constructor(
        @Optional() private readonly labs?: CourseLabService,
        @Optional() private readonly cases?: CourseCaseService,
    ) {}

    /** True when the lesson has a live lab; the tutor then reads the lab and never the older lesson store. */
    async has(lessonId: string): Promise<boolean> {
        return this.labs !== undefined && this.cases !== undefined && (await this.labs.live(lessonId)) !== null
    }

    /** The whole lab as the page shows it to this learner now, or null when the app holds no labs. */
    async lab(learnerId: string, lessonId: string, locale: LessonLocale): Promise<McpLab | null> {
        if (this.labs === undefined || this.cases === undefined) return null
        const view = await this.labs.lessonView(learnerId, lessonId, locale)
        return labOf(view, await this.cases.cases(learnerId, lessonId), locale)
    }

    /** The cases of the lab with the command that runs each. */
    async scenarios(learnerId: string, lessonId: string): Promise<ReadonlyArray<McpScenario>> {
        return this.labs === undefined ? [] : labScenariosOf(await this.labs.lessonView(learnerId, lessonId, "vi"))
    }

    /** The invariants of the lab. */
    async invariants(learnerId: string, lessonId: string): Promise<ReadonlyArray<McpInvariant>> {
        return this.labs === undefined ? [] : labInvariantsOf(await this.labs.lessonView(learnerId, lessonId, "vi"))
    }

    /** The learner's own newest run of each case, newest first. */
    async runs(learnerId: string, lessonId: string): Promise<ReadonlyArray<McpRun>> {
        const { cases } = this
        if (cases === undefined) return []
        const state = await cases.cases(learnerId, lessonId)
        const traces = await Promise.all(
            labFailedCaseIdsOf(state).map((caseId) => cases.caseTrace(learnerId, lessonId, caseId)),
        )
        return labRunsOf(
            state,
            traces.flatMap((trace) => (trace === null ? [] : [trace])),
        )
    }
}
