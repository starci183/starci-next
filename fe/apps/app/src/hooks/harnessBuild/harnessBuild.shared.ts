import { harnessBuildPath } from "@/modules/routes"
import type {
    HarnessBuildScreenView,
    HarnessBuildView,
    HarnessE2eCaseView,
    HarnessE2eOutcome,
    HarnessSelectedStageView,
    HarnessStageItemView,
    HarnessStageView,
} from "@/modules/types"
import { OUTCOME_STATES, type HarnessCommonLabels } from "@/hooks/harness"

export type { HarnessBuildScreenView } from "@/modules/types"

/** The words the builder of the build view needs, resolved by the hook. */
export type HarnessBuildWords = {
    readonly common: HarnessCommonLabels
    readonly count: (passed: number, total: number) => string
    /** What the row of a stage that is still locked says in place of its outcome. */
    readonly locked: string
    readonly position: (n: number, total: number) => string
    readonly when: (iso: string) => string
}

/** The same-shape build the skeleton draws while the first read runs. */
export const HARNESS_BUILD_PLACEHOLDER: HarnessBuildScreenView = {
    id: "placeholder",
    title: "",
    summary: "",
    keys: "",
    repository: { isBound: false, name: "", audience: "" },
    pullCommand: "",
    ranAt: " ",
    stages: [1, 2, 3].map((n) => ({
        id: `s${n}`,
        title: "",
        summary: "",
        count: "",
        outcome: "",
        state: undefined,
        isSelected: n === 1,
        href: "/",
    })),
    selected: {
        id: "s1",
        title: "",
        summary: "",
        position: "",
        count: "",
        outcome: "",
        state: undefined,
        ranAt: "",
        isLocked: false,
        why: "",
        cases: [1, 2, 3].map((n) => ({
            id: `c${n}`,
            title: "",
            outcome: "",
            state: undefined,
            isOpen: false,
        })),
        log: [],
        steps: [{ id: "step", title: "", markdown: "" }],
    },
}

/** The stage a `?stage=` query names; else the first stage not green yet; else the last one. */
const selectedOf = (build: HarnessBuildView, raw: string | undefined): HarnessStageView | undefined =>
    build.stages.find((stage) => stage.id === raw) ??
    build.stages.find((stage) => stage.outcome !== "green") ??
    build.stages.at(-1)

/** The mark the log prints for each outcome of a case. */
const MARKS: Readonly<Record<HarnessE2eCaseView["outcome"], string>> = { green: "✓", red: "✗", untested: "·" }

/** The log of the newest run of a stage, as the terminal of the learner's machine printed it. */
const logOf = (stage: HarnessStageView): ReadonlyArray<string> => [
    `$ npm run e2e -- --stage ${stage.id}`,
    ...stage.cases.map((each) => `  ${MARKS[each.outcome]} ${each.title}`),
    ...(stage.why === "" ? [] : [`  ${stage.why}`]),
]

/** The stage rows of a build, the one named selected. */
const stageRowsOf = (
    build: HarnessBuildView,
    selectedId: string,
    words: HarnessBuildWords,
): ReadonlyArray<HarnessStageItemView> =>
    build.stages.map((each) => ({
        id: each.id,
        title: each.title,
        summary: each.summary,
        count:
            each.proof === "NONE"
                ? words.count(each.passed, each.total)
                : `${words.count(each.passed, each.total)} · ${words.common.proofs[each.proof]}`,
        outcome: each.isLocked ? words.locked : words.common.outcomes[each.outcome],
        state: OUTCOME_STATES[each.outcome],
        isSelected: each.id === selectedId,
        href: harnessBuildPath(build.id, each.id),
    }))

/** The stage on screen as drawn. */
const selectedViewOf = (
    build: HarnessBuildView,
    stage: HarnessStageView,
    words: HarnessBuildWords,
): HarnessSelectedStageView => {
    const outcomeOf = (outcome: HarnessE2eOutcome): string => words.common.outcomes[outcome]
    return {
        id: stage.id,
        title: stage.title,
        summary: stage.summary,
        position: words.position(build.stages.indexOf(stage) + 1, build.stages.length),
        count: words.count(stage.passed, stage.total),
        outcome: outcomeOf(stage.outcome),
        state: OUTCOME_STATES[stage.outcome],
        ranAt: stage.ranAt === "" ? "" : words.when(stage.ranAt),
        isLocked: stage.isLocked,
        why: stage.why,
        cases: stage.cases.map((each) => ({
            id: each.id,
            title: each.title,
            outcome: outcomeOf(each.outcome),
            state: OUTCOME_STATES[each.outcome],
            isOpen: each.outcome !== "green",
        })),
        log: logOf(stage),
        steps: stage.steps,
    }
}

/** The build as drawn for the stage the route names, every word resolved; undefined for a build with no stage. */
export const buildViewOf = (
    build: HarnessBuildView,
    rawStage: string | undefined,
    words: HarnessBuildWords,
): HarnessBuildScreenView => {
    const stage = selectedOf(build, rawStage)
    return {
        id: build.id,
        title: build.title,
        summary: build.summary,
        keys: build.keys.join(" · "),
        repository: {
            isBound: build.repository.isBound,
            name: build.repository.name,
            audience: build.repository.audience,
        },
        pullCommand: build.pullCommand,
        ranAt: build.ranAt === "" ? "" : words.when(build.ranAt),
        stages: stageRowsOf(build, stage?.id ?? "", words),
        selected: stage === undefined ? HARNESS_BUILD_PLACEHOLDER.selected : selectedViewOf(build, stage, words),
    }
}
