import { Controller, Get, Param, StreamableFile } from "@nestjs/common"
import type { QueryBus } from "@nestjs/cqrs"
import { Credential, CurrentCredential, type CredentialPrincipal } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { GetCourseLabArchiveQuery } from "../../application/get-course-lab-archive.query"
import { toCourseLabArchiveOptions } from "./relay-archive.mapper"

@Controller("api/relay/courses")
/**
 * The byte door of a lab's tarballs.
 */
export class CourseLabSourceController {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Streams the lesson branch of the lab as `application/gzip`. */
    @Get(":courseId/:lessonId/bugs.tgz")
    @Credential({ kind: "tool-token" })
    async downloadBugs(
        @CurrentCredential() credential: CredentialPrincipal,
        @Param("courseId") courseId: string,
        @Param("lessonId") lessonId: string,
    ): Promise<StreamableFile> {
        const found = await this.queryBus.execute(
            new GetCourseLabArchiveQuery({
                request: {
                    device: { learnerId: credential.workspaceId, deviceId: credential.subject },
                    courseId,
                    lessonId,
                    cut: "bugs",
                },
            }),
        )
        return new StreamableFile(found.content, toCourseLabArchiveOptions(found.content, lessonId, "bugs"))
    }

    /** Streams the solution of the lab as `application/gzip`, once a submission of the learner passed. */
    @Get(":courseId/:lessonId/solution.tgz")
    @Credential({ kind: "tool-token" })
    async downloadSolution(
        @CurrentCredential() credential: CredentialPrincipal,
        @Param("courseId") courseId: string,
        @Param("lessonId") lessonId: string,
    ): Promise<StreamableFile> {
        const found = await this.queryBus.execute(
            new GetCourseLabArchiveQuery({
                request: {
                    device: { learnerId: credential.workspaceId, deviceId: credential.subject },
                    courseId,
                    lessonId,
                    cut: "solution",
                },
            }),
        )
        return new StreamableFile(found.content, toCourseLabArchiveOptions(found.content, lessonId, "solution"))
    }

    /** Streams the NestJS version of the lab as `application/gzip`, once a submission of the learner passed. */
    @Get(":courseId/:lessonId/framework/nestjs.tgz")
    @Credential({ kind: "tool-token" })
    async downloadNestjs(
        @CurrentCredential() credential: CredentialPrincipal,
        @Param("courseId") courseId: string,
        @Param("lessonId") lessonId: string,
    ): Promise<StreamableFile> {
        const found = await this.queryBus.execute(
            new GetCourseLabArchiveQuery({
                request: {
                    device: { learnerId: credential.workspaceId, deviceId: credential.subject },
                    courseId,
                    lessonId,
                    cut: "framework:nestjs",
                },
            }),
        )
        return new StreamableFile(found.content, toCourseLabArchiveOptions(found.content, lessonId, "framework:nestjs"))
    }
}
