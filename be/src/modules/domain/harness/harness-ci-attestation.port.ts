import type { GithubRun, GithubRunVerdict } from "@modules/integrations/github-oidc"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Port through which harness CI verifies whether GitHub vouches for a run. */
export interface HarnessCiAttestationVerifier {
    /** Attests the run or answers why it is refused: `unavailable` when the check could not be made, else what the token does not say. */
    attest(run: GithubRun): Promise<GithubRunVerdict>
}

/** Token of the harness CI attestation port. */
export const HARNESS_CI_ATTESTATION: unique symbol = Symbol("domain.harness.ci-attestation")

/** Injects the harness CI attestation port. Parameter type: HarnessCiAttestationVerifier. */
export const InjectHarnessCiAttestation = (): TypedParameterDecorator<HarnessCiAttestationVerifier> =>
    injector<HarnessCiAttestationVerifier>(HARNESS_CI_ATTESTATION)
