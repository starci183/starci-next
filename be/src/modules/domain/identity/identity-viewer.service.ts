import { Injectable } from "@nestjs/common"

@Injectable()
/** Reads viewer-scoped session attributes for the identity capability. */
export class IdentityViewerService {
    /** Answers the verified roles carried by the current session. */
    viewerRoles(roles: ReadonlyArray<string>): Promise<ReadonlyArray<string>> {
        return Promise.resolve(roles)
    }
}
