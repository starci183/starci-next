import {
    toHarnessBuildSummaryWires,
    toHarnessBuildWire,
    toHarnessDoctorWire,
    toHarnessDocSummaryWires,
    toHarnessDocWire,
    toHarnessGuideSummaryWires,
    toHarnessGuideWire,
    toHarnessHubWire,
    toHarnessTrapWires,
    type HarnessBuildSummaryView,
    type HarnessBuildView,
    type HarnessDocSummaryView,
    type HarnessDocView,
    type HarnessDoctorView,
    type HarnessGuideSummaryView,
    type HarnessGuideView,
    type HarnessHubView,
    type HarnessTrapView,
} from "@modules/domain/harness"
import type { IdentityPrincipal } from "@modules/domain/identity"
import type { ExecuteParams, PublicExecuteParams } from "@modules/platform/cqrs"
import type {
    BindHarnessBuildRequest,
    HarnessBuildRequest,
    HarnessDocRequest,
    HarnessGuideRequest,
    HarnessGuidesRequest,
    HarnessLocaleRequest,
    HarnessTrialsRequest,
} from "../../application/harness.contracts"
import type { BindHarnessBuildInput } from "./dto/bind-harness-build.input"
import type { HarnessBuildInput } from "./dto/harness-build.input"
import type { HarnessBuildSummaryType } from "./dto/harness-build-summary.type"
import type { HarnessBuildType } from "./dto/harness-build.type"
import type { HarnessDocInput } from "./dto/harness-doc.input"
import type { HarnessDocSummaryType } from "./dto/harness-doc-summary.type"
import type { HarnessDocType } from "./dto/harness-doc.type"
import type { HarnessDoctorInput } from "./dto/harness-doctor.input"
import type { HarnessDoctorType } from "./dto/harness-doctor.type"
import type { HarnessGuideInput } from "./dto/harness-guide.input"
import type { HarnessGuideSummaryType } from "./dto/harness-guide-summary.type"
import type { HarnessGuideType } from "./dto/harness-guide.type"
import type { HarnessGuidesInput } from "./dto/harness-guides.input"
import type { HarnessHubType } from "./dto/harness-hub.type"
import type { HarnessLocaleInput } from "./dto/harness-locale.input"
import type { HarnessTrapType } from "./dto/harness-trap.type"
import type { HarnessTrialsInput } from "./dto/harness-trials.input"

/** Maps the locale input and the session to the message params. */
export const toLocaleParams = (
    identity: IdentityPrincipal | undefined,
    input: HarnessLocaleInput,
): PublicExecuteParams<HarnessLocaleRequest> => ({
    request: { locale: input.locale, viewerId: identity?.subject },
})

/** Maps the build input and the session to the message params. */
export const toHarnessBuildParams = (
    identity: IdentityPrincipal | undefined,
    input: HarnessBuildInput,
): PublicExecuteParams<HarnessBuildRequest> => ({
    request: { locale: input.locale, id: input.id, viewerId: identity?.subject },
})

/** Maps the guides input and the session to the message params. */
export const toHarnessGuidesParams = (
    identity: IdentityPrincipal | undefined,
    input: HarnessGuidesInput,
): PublicExecuteParams<HarnessGuidesRequest> => ({
    request: { locale: input.locale, tool: input.tool, viewerId: identity?.subject },
})

/** Maps the guide input and the session to the message params. */
export const toHarnessGuideParams = (
    identity: IdentityPrincipal | undefined,
    input: HarnessGuideInput,
): PublicExecuteParams<HarnessGuideRequest> => ({
    request: { locale: input.locale, tool: input.tool, slug: input.slug, viewerId: identity?.subject },
})

/** Maps the doc input and the session to the message params. */
export const toHarnessDocParams = (
    identity: IdentityPrincipal | undefined,
    input: HarnessDocInput,
): PublicExecuteParams<HarnessDocRequest> => ({
    request: { locale: input.locale, slug: input.slug, viewerId: identity?.subject },
})

/** Maps the doctor input and the session to the message params. */
export const toHarnessDoctorParams = (
    identity: IdentityPrincipal,
    input: HarnessDoctorInput,
): ExecuteParams<HarnessGuidesRequest> => ({
    request: { locale: input.locale, tool: input.tool },
    principal: { id: identity.subject, role: "authenticated" },
})

/** Maps the trials input and the session to the message params. */
export const toHarnessTrialsParams = (
    identity: IdentityPrincipal,
    input: HarnessTrialsInput,
): ExecuteParams<HarnessTrialsRequest> => ({
    request: { locale: input.locale, tool: input.tool },
    principal: { id: identity.subject, role: "authenticated" },
})

/** Maps the bind input and the session to the message params. */
export const toBindParams = (
    identity: IdentityPrincipal,
    input: BindHarnessBuildInput,
): ExecuteParams<BindHarnessBuildRequest> => ({
    request: { buildId: input.buildId, repository: input.repository },
    principal: { id: identity.subject, role: "authenticated" },
})

/** Maps the hub to its GraphQL type. */
export const toHarnessHubType = (view: HarnessHubView): HarnessHubType => toHarnessHubWire(view)

/** Maps the build list to its GraphQL types. */
export const toHarnessBuildSummaryTypes = (
    views: ReadonlyArray<HarnessBuildSummaryView>,
): Array<HarnessBuildSummaryType> => toHarnessBuildSummaryWires(views)

/** Maps one build to its GraphQL type. */
export const toHarnessBuildType = (view: HarnessBuildView): HarnessBuildType => toHarnessBuildWire(view)

/** Maps the guide list to its GraphQL types. */
export const toHarnessGuideSummaryTypes = (
    views: ReadonlyArray<HarnessGuideSummaryView>,
): Array<HarnessGuideSummaryType> => toHarnessGuideSummaryWires(views)

/** Maps one guide to its GraphQL type. */
export const toHarnessGuideType = (view: HarnessGuideView): HarnessGuideType => toHarnessGuideWire(view)

/** Maps the doc list to its GraphQL types. */
export const toHarnessDocSummaryTypes = (views: ReadonlyArray<HarnessDocSummaryView>): Array<HarnessDocSummaryType> =>
    toHarnessDocSummaryWires(views)

/** Maps one doc to its GraphQL type. */
export const toHarnessDocType = (view: HarnessDocView): HarnessDocType => toHarnessDocWire(view)

/** Maps the doctor of a tool to its GraphQL type. */
export const toHarnessDoctorType = (view: HarnessDoctorView): HarnessDoctorType => toHarnessDoctorWire(view)

/** Maps the traps to their GraphQL types. */
export const toHarnessTrapTypes = (views: ReadonlyArray<HarnessTrapView>): Array<HarnessTrapType> =>
    toHarnessTrapWires(views)
