import { Injectable, Optional } from "@nestjs/common"
import { createGithubOidcVerifier, type GithubOidcVerifier } from "@modules/integrations/github-oidc"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import type { CiAttestationVerifier } from "./project-ci-attestation.port"
import { InjectProjectHttp, InjectProjectOptions, type ProjectJwksHttp } from "./project.decorators"
import type { ProjectOptions } from "./project.options"
import type { CiAttestation, CiAttestationRequest } from "./project-params.contracts"
import { DEFAULT_CI_OIDC_AUDIENCE } from "./project-repository.service"

@Injectable()
/**
 * The GitHub Actions OIDC verifier of CI runs (decision Q-PJ-1): it checks the run's token against the bound repository, the commit
 * and the run id with the shared GitHub verifier. GitHub unreachable leaves the run signed-only (`unavailable`), never a throw.
 */
export class GithubOidcClient implements CiAttestationVerifier {
    private readonly audience: string
    private readonly verifier: GithubOidcVerifier

    constructor(
        @InjectProjectHttp() http: ProjectJwksHttp,
        @InjectClock() clock: Clock,
        @InjectProjectOptions() options: ProjectOptions,
        @Optional() @InjectLogger() logger?: Logger,
    ) {
        this.audience = options.ciOidcAudience ?? DEFAULT_CI_OIDC_AUDIENCE
        this.verifier = createGithubOidcVerifier({ http, clock, logger })
    }

    /** Attests the run, or answers why it stays signed-only. */
    async attest(request: CiAttestationRequest): Promise<CiAttestation> {
        const verdict = await this.verifier.verify({ ...request, audience: this.audience })
        return verdict.kind === "attested" ? verdict : { kind: "signed-only", reason: verdict.reason }
    }
}
