import { Injectable } from "@nestjs/common"
import { ProjectError, ProjectErrorCode } from "./errors/project.error"
import { assertSubscriber } from "./project-access.policy"
import { ProjectCheckDocumentService } from "./project-check-document.service"
import { ProjectCheckSetService } from "./project-check-set.service"
import { InjectProjectEntitlement, type ProjectEntitlementPort } from "./project-entitlement.port"
import type { ProjectKitFile, ProjectKitView } from "./project-starter-kit.contracts"

const fileOf = (body: Readonly<Record<string, unknown>>): ProjectKitFile => {
    const { path, text, sha256 } = body
    if (typeof path !== "string" || typeof text !== "string" || typeof sha256 !== "string") {
        throw new ProjectError({ code: ProjectErrorCode.ChecksUnavailable, params: { detail: "PROJECT_KIT_INVALID" } })
    }
    return { path, text, sha256 }
}

@Injectable()
/**
 * The starter kit of a learner project (`starci/`, its e2e flows and the CI templates), from the `project-kit` set the seed door
 * stored. Projects are for subscribers only, so the kit is handed to a learner with Premium and to nobody else.
 */
export class ProjectStarterKitService {
    constructor(
        @InjectProjectEntitlement() private readonly entitlement: ProjectEntitlementPort,
        private readonly documents: ProjectCheckDocumentService,
        private readonly checks: ProjectCheckSetService,
    ) {}

    /** The kit files with their sha256 and the milestones their e2e flows belong to; PROJECT_CHECKS_UNAVAILABLE when none is stored. */
    async read(learnerId: string): Promise<ProjectKitView> {
        await assertSubscriber(this.entitlement, learnerId)
        const rows = await this.documents.readKit()
        if (rows.length === 0) {
            throw new ProjectError({ code: ProjectErrorCode.ChecksUnavailable, params: { detail: "no kit" } })
        }
        const set = await this.checks.current()
        return {
            files: rows.map((row) => fileOf(row.body)),
            milestones: set.milestones.map((milestone) => ({ id: milestone.id, concepts: milestone.concepts })),
            defaultMilestone: set.kinds.app[0] ?? null,
        }
    }
}
