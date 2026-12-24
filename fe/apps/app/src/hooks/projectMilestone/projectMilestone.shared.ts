import type { useFormatter, useTranslations } from "next-intl"
import type { ProjectIssue } from "@/hooks/projects"
import type { ProjectMilestoneRead } from "@/hooks/swr"
import { APP_ROUTES } from "@/modules/routes"
import type { ConceptCardView, EvidenceChipView, EvidenceRunView, ProjectMilestoneView } from "@/modules/types"

type Translate = ReturnType<typeof useTranslations>
type ConceptRead = ProjectMilestoneRead["concepts"][number]
type Formatter = ReturnType<typeof useFormatter>

/** The words of the refusal of the last command; empty for none. */
export const issueWordsOf = (t: Translate, issue: ProjectIssue): string => {
    switch (issue) {
        case "none":
            return ""
        case "premiumRequired":
            return t("milestone.error.premiumRequired")
        case "excerptCredential":
            return t("milestone.error.excerptSecret")
        case "limit":
            return t("milestone.error.limit")
        case "notReady":
            return t("milestone.error.notReady")
        case "invalidLocation":
            return t("milestone.error.invalidLocation")
        case "invalidExplanation":
            return t("milestone.error.invalidExplanation")
        case "invalidEndpoint":
            return t("milestone.error.invalidEndpoint")
        case "coach":
            return t("milestone.error.coach")
        case "invalid":
        case "targetRefused":
        case "deployedMissing":
        case "rateLimited":
        case "other":
            return t("milestone.error.other")
    }
}

/** The tone of a badge by the state of a concept. */
const runStateOf = (state: string): ConceptCardView["runState"] => {
    if (state === "proved") return "done"
    return state === "practising" ? "inProgress" : undefined
}

/** The tone of a chip by the state of its evidence slot. */
const chipStateOf = (state: string): EvidenceChipView["runState"] => {
    if (state === "pass") return "done"
    return state === "fail" ? "error" : undefined
}

/** The tone of a result by the state of its evidence slot. */
const resultToneOf = (state: string): "success" | "warning" | "muted" => {
    if (state === "pass") return "success"
    return state === "fail" ? "warning" : "muted"
}

/** The mark of a chip: whether the latest pass is proof or practice, or empty when nothing passed. */
const chipMarkOf = (t: Translate, slot: ConceptRead["slots"][number]): string => {
    if (slot.state === "fail") return t("milestone.slotState.fail")
    if (slot.state !== "pass") return ""
    return slot.proof ? t("milestone.proofMark") : t("milestone.practiceMark")
}

/** The chips of a concept: one per evidence slot, with its state and whether the latest pass is proof or practice. */
const chipsOf = (t: Translate, concept: ConceptRead): ReadonlyArray<EvidenceChipView> =>
    concept.slots.map((slot) => ({
        id: slot.slot,
        label: t(`milestone.slotShort.${slot.slot}`),
        state: t(`milestone.slotState.${slot.state}`),
        runState: chipStateOf(slot.state),
        mark: chipMarkOf(t, slot),
        isProof: slot.state === "pass" && slot.proof,
    }))

/** The card of one concept, from the read. */
export const conceptCardOf = (t: Translate, concept: ConceptRead): ConceptCardView => {
    const lessonHref = concept.lesson === null ? "" : APP_ROUTES.essentials
    const fallbackHref = lessonHref === "" ? APP_ROUTES.essentials : lessonHref
    const relearnLabel = concept.lesson === null ? "" : t("milestone.relearn", { title: concept.lesson.title })
    return {
        id: concept.id,
        label: concept.label,
        stateLabel: t(`milestone.conceptState.${concept.state}`),
        runState: runStateOf(concept.state),
        kindLabel: t(`milestone.kind.${concept.kind}`),
        proofLine: t("milestone.proofLine", {
            kinds: concept.slots.map((slot) => t(`milestone.proofKind.${slot.slot}`)).join(" · "),
        }),
        lessonHref,
        lessonTitle: concept.lesson?.title ?? "",
        where: concept.location ?? t("milestone.noWhere"),
        comingSoon: concept.comingSoon,
        chips: chipsOf(t, concept),
        rejection:
            concept.failing === null
                ? undefined
                : {
                      text: t(`reason.${concept.failing.reason}`, {
                          ...Object.fromEntries(concept.failing.facts.map((fact) => [fact.key, fact.value])),
                          placeholder: "{{message}}",
                      }),
                      question: concept.failing.question,
                      relearnLabel: relearnLabel === "" ? t("milestone.relearnPlain") : relearnLabel,
                      relearnHref: fallbackHref,
                  },
        aiQuestion: concept.aiQuestion ?? "",
        relearnLabel,
        relearnHref: lessonHref,
        needsCodeRead: concept.slots.some((slot) => slot.slot === "code-read"),
    }
}

/** The level of a passing result: proved or practising; empty for a result that did not pass. */
const levelOf = (t: Translate, slot: ConceptRead["slots"][number]): string => {
    if (slot.state !== "pass") return ""
    return t(slot.proof ? "milestone.levelProved" : "milestone.levelPractice")
}

/** The evidence runs of the milestone: one row per slot that has a result. */
const runsOf = (t: Translate, format: Formatter, read: ProjectMilestoneRead): ReadonlyArray<EvidenceRunView> =>
    read.concepts.flatMap((concept) =>
        concept.slots
            .filter((slot) => slot.state !== "pending")
            .map((slot) => ({
                id: `${concept.id}-${slot.slot}`,
                concept: concept.label,
                evidence: t(`milestone.slot.${slot.slot}`),
                resultLabel: t(`milestone.result.${slot.state}`),
                resultTone: resultToneOf(slot.state),
                levelLabel: levelOf(t, slot),
                when: slot.at === null ? "" : format.relativeTime(new Date(slot.at)),
            })),
    )

/** The milestone as it is drawn, from the read. */
export const projectMilestoneViewOf = (
    t: Translate,
    format: Formatter,
    read: ProjectMilestoneRead,
): ProjectMilestoneView => {
    const isDone = read.milestone.state === "done"
    const isTodo = !isDone && read.milestone.state === "todo"
    const openLabel = isTodo ? "milestone.conceptState.todo" : "milestone.stateOpen"
    const openState = isTodo ? undefined : "inProgress"
    // The proved count leaves out a concept whose lesson is still being written, so the head says how many it leaves out.
    const uncounted = read.concepts.filter((concept) => concept.comingSoon).length
    return {
        title: read.milestone.title,
        projectName: read.project.name,
        intro: [
            t("milestone.provedLine", { proved: read.milestone.provedCount, count: read.milestone.conceptCount }),
            ...(uncounted === 0 ? [] : [t("milestone.uncounted", { count: uncounted })]),
        ].join(" · "),
        stateLabel: t(isDone ? "milestone.stateDone" : openLabel),
        runState: isDone ? "done" : openState,
        runs: runsOf(t, format, read),
        concepts: read.concepts.map((concept) => conceptCardOf(t, concept)),
    }
}
