import { Injectable, Optional } from "@nestjs/common"
import type {
    HarnessBuildSummaryView,
    HarnessBuildView,
    HarnessDoctorView,
    HarnessGuideView,
    HarnessHubView,
    HarnessLocale,
    HarnessTool,
    HarnessTrapView,
} from "./harness.contracts"
import { HarnessReadService } from "./harness-read.service"
import { InjectHarnessRelayResults, type HarnessRelayResults } from "./harness-relay.port"

/** Parameters for reading the hub or build list for an optional viewer. */
export interface HarnessViewerLocaleParams {
    readonly viewerId?: string | undefined
    readonly locale: HarnessLocale
}

/** Parameters for reading one build for an optional viewer. */
export interface HarnessViewerBuildParams extends HarnessViewerLocaleParams {
    readonly id: string
}

/** Parameters for reading one guide for an optional viewer. */
export interface HarnessViewerGuideParams extends HarnessViewerLocaleParams {
    readonly tool: HarnessTool
    readonly slug: string
}

/** Parameters for reading trial traps for a signed-in learner. */
export interface HarnessViewerTrialsParams {
    readonly learnerId: string
    readonly locale: HarnessLocale
    readonly tool?: HarnessTool | null | undefined
}

@Injectable()
/**
 * Coordinates harness reads with optional relayed practice results for a viewer.
 */
export class HarnessViewerService {
    constructor(
        private readonly harness: HarnessReadService,
        @Optional() @InjectHarnessRelayResults() private readonly relay?: HarnessRelayResults,
    ) {}

    /** Reads one build with its stages, steps, and e2e states merged with relayed results. */
    async build(params: HarnessViewerBuildParams): Promise<HarnessBuildView> {
        const results =
            params.viewerId === undefined || this.relay === undefined
                ? []
                : await this.relay.buildResults(params.viewerId)
        return this.harness.build(params.viewerId, params.locale, params.id, results)
    }

    /** Reads all builds with progress merged with relayed results. */
    async builds(params: HarnessViewerLocaleParams): Promise<ReadonlyArray<HarnessBuildSummaryView>> {
        const results =
            params.viewerId === undefined || this.relay === undefined
                ? []
                : await this.relay.buildResults(params.viewerId)
        return this.harness.builds(params.viewerId, params.locale, results)
    }

    /** Reads doctor probes for one tool merged with relayed results. */
    async doctor(learnerId: string, tool: HarnessTool, locale: HarnessLocale): Promise<HarnessDoctorView> {
        const rows = this.relay === undefined ? [] : await this.relay.doctorResults(learnerId)
        return this.harness.doctor(tool, locale, rows)
    }

    /** Reads one guide with its sections and probe results merged with relayed results. */
    async guide(params: HarnessViewerGuideParams): Promise<HarnessGuideView> {
        const rows =
            params.viewerId === undefined || this.relay === undefined
                ? []
                : await this.relay.doctorResults(params.viewerId)
        return this.harness.guide(params.tool, params.slug, params.locale, rows)
    }

    /** Reads the /harness hub with learner counts merged with relayed results. */
    async hub(params: HarnessViewerLocaleParams): Promise<HarnessHubView> {
        if (params.viewerId === undefined || this.relay === undefined) {
            return this.harness.hub(params.viewerId, params.locale, [], [])
        }
        const [builds, doctor] = await Promise.all([
            this.relay.buildResults(params.viewerId),
            this.relay.doctorResults(params.viewerId),
        ])
        return this.harness.hub(params.viewerId, params.locale, builds, doctor)
    }

    /** Reads trial traps merged with relayed results. */
    async trials(params: HarnessViewerTrialsParams): Promise<ReadonlyArray<HarnessTrapView>> {
        const rows = this.relay === undefined ? [] : await this.relay.trialResults(params.learnerId)
        return this.harness.trials(params.locale, params.tool ?? null, rows)
    }
}
