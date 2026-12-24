import { Injectable } from "@nestjs/common"
import {
    createGithubOidcVerifier,
    type GithubKeysHttp,
    type GithubOidcVerifier,
    type GithubRun,
    type GithubRunVerdict,
} from "@modules/integrations/github-oidc"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import type { HarnessCiAttestationVerifier } from "./harness-ci-attestation.port"
import { InjectHarnessHttp, InjectHarnessOptions } from "./harness.decorators"
import { HARNESS_DEFAULT_CI_OIDC_AUDIENCE, type HarnessOptions } from "./harness.options"

@Injectable()
/**
 * The attestation of harness CI runs by GitHub: the run's OIDC token must be signed by GitHub for the harness audience (the one a
 * binding tells the learner to ask for) and name the bound repository, the commit and the run. A check that cannot be made is
 * `unavailable`, which the intake refuses like any other run nobody vouched for.
 */
export class HarnessGithubAttestationClient implements HarnessCiAttestationVerifier {
    private readonly verifier: GithubOidcVerifier

    constructor(
        @InjectHarnessHttp() http: GithubKeysHttp,
        @InjectClock() clock: Clock,
        @InjectLogger() logger: Logger,
        @InjectHarnessOptions() options: HarnessOptions,
    ) {
        const audience = options.ciOidcAudience ?? HARNESS_DEFAULT_CI_OIDC_AUDIENCE
        this.verifier = createGithubOidcVerifier({ http, clock, logger, audience })
    }

    /** Attests the run or answers why it is refused; it never throws. */
    attest(run: GithubRun): Promise<GithubRunVerdict> {
        return this.verifier.verify(run)
    }
}
