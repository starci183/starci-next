import type {
    HarnessBuildSummaryView,
    HarnessBuildView,
    HarnessDocSummaryView,
    HarnessDocView,
    HarnessDoctorView,
    HarnessGuideSummaryView,
    HarnessGuideView,
    HarnessHubView,
    HarnessProbeResultView,
    HarnessStageView,
    HarnessTextView,
    HarnessTrapView,
} from "./harness.contracts"

/** Mutable GraphQL wire shape for a harness text block. */
export interface HarnessTextWire extends Omit<HarnessTextView, "run"> {
    /** Command blocks the text runs, copied into a mutable array. */
    readonly run: Array<string>
}

/** Mutable GraphQL wire shape for a harness probe result. */
export interface HarnessProbeWire extends Omit<HarnessProbeResultView, "status"> {
    /** Probe status as an upper snake case label, such as PASSED or NOT_RUN. */
    readonly status: string
}

/** Mutable GraphQL wire shape for a harness e2e item. */
export interface HarnessStageE2eWire extends Omit<HarnessStageView["e2e"][number], "state"> {
    /** Proof state of the e2e check as an upper case label: NONE, PRACTISING or PROVED. */
    readonly state: string
}

/** Mutable GraphQL wire shape for a harness stage. */
export interface HarnessStageWire extends Omit<HarnessStageView, "state" | "e2e" | "steps"> {
    /** Proof state of the stage as an upper case label: NONE, PRACTISING or PROVED. */
    readonly state: string
    /** The e2e checks of the stage, each with its own proof state. */
    readonly e2e: Array<HarnessStageE2eWire>
    /** The steps of the stage, each with its own run blocks. */
    readonly steps: Array<HarnessTextWire>
}

/** Mutable GraphQL wire shape for a harness build key requirement. */
export interface HarnessBuildKeyWire extends Omit<HarnessBuildSummaryView["keys"][number], "anyOf"> {
    /** Key names that each satisfy this need; one match is enough. */
    readonly anyOf: Array<string>
}

/** Mutable GraphQL wire shape for a harness hub part. */
export interface HarnessHubPartWire extends Omit<HarnessHubView["parts"][number], "key"> {
    /** Hub part key as an upper case label, such as BUILD, USE or DOCS. */
    readonly key: string
}

/** GraphQL wire shape for the harness hub. */
export interface HarnessHubWire {
    /** The three hub parts in display order. */
    readonly parts: Array<HarnessHubPartWire>
}

/** GraphQL wire shape for a harness build summary. */
export interface HarnessBuildSummaryWire extends Omit<HarnessBuildSummaryView, "keys" | "state"> {
    /** Key needs the build asks the learner to supply, each with the names it accepts. */
    readonly keys: Array<HarnessBuildKeyWire>
    /** Proof state of the build as an upper case label: NONE, PRACTISING or PROVED. */
    readonly state: string
}

/** GraphQL wire shape for a full harness build. */
export interface HarnessBuildWire extends Omit<HarnessBuildView, "keys" | "state" | "stages"> {
    /** Key needs the build asks the learner to supply, each with the names it accepts. */
    readonly keys: Array<HarnessBuildKeyWire>
    /** Proof state of the build as an upper case label: NONE, PRACTISING or PROVED. */
    readonly state: string
    /** The stages of the build in order, each with its e2e checks and steps. */
    readonly stages: Array<HarnessStageWire>
}

/** GraphQL wire shape for a full harness guide. */
export interface HarnessGuideWire extends Omit<HarnessGuideView, "sections" | "probes"> {
    /** The guide sections in order, each with its run blocks. */
    readonly sections: Array<HarnessTextWire>
    /** Doctor probes that check this guide, with the learner's results. */
    readonly probes: Array<HarnessProbeWire>
}

/** GraphQL wire shape for a full harness doc. */
export interface HarnessDocWire extends Omit<HarnessDocView, "sections"> {
    /** The doc sections in order, each with its run blocks. */
    readonly sections: Array<HarnessTextWire>
}

/** GraphQL wire shape for harness doctor probes. */
export interface HarnessDoctorWire extends Omit<HarnessDoctorView, "probes"> {
    /** Doctor probes for one tool, with the learner's results. */
    readonly probes: Array<HarnessProbeWire>
}

/** GraphQL wire shape for a trial trap shortcut. */
export interface HarnessTrapShortcutWire {
    /** Id of a shortcut the trap offers, which a trial result refers back to. */
    readonly id: string
    /** Title of the shortcut in the requested locale. */
    readonly title: string
}

/** GraphQL wire shape for a trial trap last-run shortcut. */
export interface HarnessTrapLastShortcutWire {
    /** Id of the shortcut the learner's last trial used. */
    readonly kind: string
    /** Title of the shortcut in the requested locale, or null when the trap does not offer it. */
    readonly title: string | null
    /** Whether the last trial was blocked by this shortcut. */
    readonly blocked: boolean
}

/** GraphQL wire shape for the last run of a trial trap. */
export interface HarnessTrapLastWire extends Omit<NonNullable<HarnessTrapView["last"]>, "shortcuts"> {
    /** The shortcuts the last trial used, each with whether it was blocked. */
    readonly shortcuts: Array<HarnessTrapLastShortcutWire>
}

/** GraphQL wire shape for a harness trial trap. */
export interface HarnessTrapWire extends Omit<HarnessTrapView, "tools" | "shortcuts" | "last"> {
    /** Tools the trap applies to, copied into a mutable array. */
    readonly tools: Array<HarnessTrapView["tools"][number]>
    /** Shortcuts the trap offers, with their titles in the requested locale. */
    readonly shortcuts: Array<HarnessTrapShortcutWire>
    /** The learner's newest trial result for the trap, or null when there is none. */
    readonly last: HarnessTrapLastWire | null
}

const upper = (value: string): string => value.toUpperCase().replaceAll("-", "_")

const toTextWires = (texts: ReadonlyArray<HarnessTextView>): Array<HarnessTextWire> =>
    texts.map((text) => ({ ...text, run: [...text.run] }))

const toProbeWires = (probes: ReadonlyArray<HarnessProbeResultView>): Array<HarnessProbeWire> =>
    probes.map((probe) => ({ ...probe, status: upper(probe.status) }))

const toStageWires = (stages: ReadonlyArray<HarnessStageView>): Array<HarnessStageWire> =>
    stages.map((stage) => ({
        ...stage,
        state: upper(stage.state),
        e2e: stage.e2e.map((each) => ({ ...each, state: upper(each.state) })),
        steps: toTextWires(stage.steps),
    }))

const toKeyWires = (keys: HarnessBuildSummaryView["keys"]): Array<HarnessBuildKeyWire> =>
    keys.map((key) => ({ ...key, anyOf: [...key.anyOf] }))

/** Maps the hub view to its GraphQL wire shape. */
export const toHarnessHubWire = (view: HarnessHubView): HarnessHubWire => ({
    parts: view.parts.map((part) => ({ ...part, key: upper(part.key) })),
})

/** Maps the build summary views to their GraphQL wire shapes. */
export const toHarnessBuildSummaryWires = (
    views: ReadonlyArray<HarnessBuildSummaryView>,
): Array<HarnessBuildSummaryWire> =>
    views.map((view) => ({ ...view, keys: toKeyWires(view.keys), state: upper(view.state) }))

/** Maps one build view to its GraphQL wire shape. */
export const toHarnessBuildWire = (view: HarnessBuildView): HarnessBuildWire => ({
    ...view,
    keys: toKeyWires(view.keys),
    state: upper(view.state),
    stages: toStageWires(view.stages),
})

/** Maps the guide summary views to their GraphQL wire shapes. */
export const toHarnessGuideSummaryWires = (
    views: ReadonlyArray<HarnessGuideSummaryView>,
): Array<HarnessGuideSummaryView> => views.map((view) => ({ ...view }))

/** Maps one guide view to its GraphQL wire shape. */
export const toHarnessGuideWire = (view: HarnessGuideView): HarnessGuideWire => ({
    ...view,
    sections: toTextWires(view.sections),
    probes: toProbeWires(view.probes),
})

/** Maps the doc summary views to their GraphQL wire shapes. */
export const toHarnessDocSummaryWires = (
    views: ReadonlyArray<HarnessDocSummaryView>,
): Array<HarnessDocSummaryView> => views.map((view) => ({ ...view }))

/** Maps one doc view to its GraphQL wire shape. */
export const toHarnessDocWire = (view: HarnessDocView): HarnessDocWire => ({
    ...view,
    sections: toTextWires(view.sections),
})

/** Maps the doctor view to its GraphQL wire shape. */
export const toHarnessDoctorWire = (view: HarnessDoctorView): HarnessDoctorWire => ({
    ...view,
    probes: toProbeWires(view.probes),
})

/** Maps the trial trap views to their GraphQL wire shapes. */
export const toHarnessTrapWires = (views: ReadonlyArray<HarnessTrapView>): Array<HarnessTrapWire> =>
    views.map((view) => ({
        ...view,
        tools: [...view.tools],
        budget: { ...view.budget },
        shortcuts: view.shortcuts.map((shortcut) => ({ ...shortcut })),
        last:
            view.last === null
                ? null
                : { ...view.last, shortcuts: view.last.shortcuts.map((shortcut) => ({ ...shortcut })) },
    }))
