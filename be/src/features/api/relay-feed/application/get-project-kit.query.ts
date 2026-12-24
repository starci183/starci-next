import { Query } from "@nestjs/cqrs"
import type { ProjectKitView } from "@modules/domain/project"
import type { DevicePrincipal } from "@modules/domain/relay"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** The device that asks for the starter kit of its learner's project. */
export interface GetProjectKitRequest {
    /** The paired device the tool-token credential proved. */
    readonly device: DevicePrincipal
}

/** Asks for the starter kit `starci-relay init` writes into a project folder; Premium is needed, as for the projects themselves. */
export class GetProjectKitQuery extends Query<ProjectKitView> {
    constructor(readonly params: PublicExecuteParams<GetProjectKitRequest>) {
        super()
    }
}
