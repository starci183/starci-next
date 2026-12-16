import { injector, type TypedParameterDecorator } from "@modules/platform/composition"

/** Inputs to verify a GitHub Actions OIDC token for a harness CI delivery. */
export interface HarnessCiAttestationRequest {
    /** The bearer OIDC token from GitHub Actions. */
    readonly token: string
    /** The bound `owner/name` repository. */
    readonly repository: string
    /** The GitHub repository id recorded on the first attested run, or null. */
    readonly repositoryId: string | null
    /** The commit SHA reported by the CI run, or null. */
    readonly commit: string | null
    /** The GitHub Actions run id. */
    readonly runId: string
}

/** Attested outcome returned by the verifier. */
export interface HarnessCiAttested {
    /** Discriminator. */
    readonly kind: "attested"
    /** The GitHub repository id from the verified token. */
    readonly repositoryId: string
}

/** Refused outcome returned by the verifier. */
export interface HarnessCiUnattested {
    /** Discriminator. */
    readonly kind: "unattested"
    /** Short reason code for logging. */
    readonly reason: string
}

/** Outcome of verifying a harness CI run's OIDC token. */
export type HarnessCiAttestation = HarnessCiAttested | HarnessCiUnattested

/** Port through which harness CI verifies whether GitHub vouches for a run. */
export interface HarnessCiAttestationVerifier {
    /** Attests the run or answers why it stays unattested. */
    attest(request: HarnessCiAttestationRequest): Promise<HarnessCiAttestation>
}

/** Token of the harness CI attestation port. */
export const HARNESS_CI_ATTESTATION: unique symbol = Symbol("domain.harness.ci-attestation")

/** Injects the harness CI attestation port. Parameter type: HarnessCiAttestationVerifier. */
export const InjectHarnessCiAttestation = (): TypedParameterDecorator<HarnessCiAttestationVerifier> =>
    injector<HarnessCiAttestationVerifier>(HARNESS_CI_ATTESTATION)
