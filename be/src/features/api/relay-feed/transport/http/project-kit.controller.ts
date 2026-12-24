import { Controller, Get } from "@nestjs/common"
import type { QueryBus } from "@nestjs/cqrs"
import { Credential, CurrentCredential, type CredentialPrincipal } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { GetProjectKitQuery } from "../../application/get-project-kit.query"
import type { ProjectKitResponse } from "./dto/project-kit.response"
import { toProjectKitResponse } from "./project-kit.mapper"

@Controller("api/relay/projects")
/**
 * The door `starci-relay init` reads the starter kit from, for the paired device that sends its token: 401 without a device, 403
 * without Premium.
 */
export class ProjectKitController {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Answers the kit files with their sha256 and the milestones their e2e flows belong to. */
    @Get("kit")
    @Credential({ kind: "tool-token" })
    async read(@CurrentCredential() credential: CredentialPrincipal): Promise<ProjectKitResponse> {
        const found = await this.queryBus.execute(
            new GetProjectKitQuery({
                request: { device: { learnerId: credential.workspaceId, deviceId: credential.subject } },
            }),
        )
        return toProjectKitResponse(found)
    }
}
