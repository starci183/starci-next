"use client"

import { navigation } from "@starci-next/i18n/navigation"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { projectMilestoneViewOf, useProjectMilestoneLabels } from "@/hooks/projectMilestone"
import { isProjectMissing, isProjectPremiumRequired } from "@/hooks/projects"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryProjectMilestoneSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { projectConceptPath } from "@/modules/routes"
import { PROJECT_MILESTONE_PLACEHOLDER, type ConceptCardView } from "@/modules/types"
import { ProjectMilestoneBase } from "./component"

/** What the route hands the milestone block: the segments of the address. */
type ProjectMilestoneProps = { readonly projectId: string; readonly milestoneId: string }

/** What the alert says under its title: why the one concept failed and what the teacher asks, or each failing concept with its reason. */
const failingTextOf = (failing: ReadonlyArray<ConceptCardView>, asks: string): string => {
    const [only] = failing
    if (failing.length !== 1) {
        return failing.map((concept) => `${concept.label}: ${concept.rejection?.text ?? ""}.`).join(" ")
    }
    const question = only?.rejection?.question ?? ""
    return [`${only?.rejection?.text ?? ""}.`, question === "" ? "" : `${asks}: ${question}`]
        .filter((part) => part !== "")
        .join(" ")
}

/** The connected milestone screen: the concept list with its proof, the evidence runs, and the forms that point at code and ask the AI teacher. */
export const ProjectMilestone = (props: ProjectMilestoneProps) => {
    const t = useTranslations("app.projects")
    const format = useFormatter()
    const read = useQueryProjectMilestoneSwr({
        projectId: props.projectId,
        milestoneId: props.milestoneId,
        locale: useLocale(),
    })
    const labels = useProjectMilestoneLabels(props.projectId)
    const router = navigation.useRouter()
    useDocumentTitle(read.data === undefined ? undefined : `${read.data.milestone.title} · ${t("pageTitle")}`)
    const view = read.data === undefined ? undefined : projectMilestoneViewOf(t, format, read.data)
    const failing = (view?.concepts ?? []).filter((concept) => concept.rejection !== undefined)
    const first = failing[0]
    const runs = view?.runs ?? []
    // The newest run by its time, not by its place in the list: the list is in the order of the concepts.
    const latestAt = (read.data?.concepts ?? [])
        .flatMap((concept) => concept.slots.filter((slot) => slot.state !== "pending" && slot.at !== null))
        .map((slot) => slot.at ?? "")
        .toSorted((left, right) => left.localeCompare(right))
        .at(-1)
    const latestRun = latestAt === undefined ? undefined : { when: format.relativeTime(new Date(latestAt)) }
    // While the first read runs the row is a skeleton, never "nothing has run".
    const settledRuns =
        runs.length === 0
            ? labels.runsEmpty
            : t("milestone.runsSummary", { count: runs.length, when: latestRun?.when ?? "" })
    const runsSummary = read.data === undefined ? "\u00a0".repeat(12) : settledRuns
    return (
        <ProjectMilestoneBase
            props={{
                slot: mapSlot(slotOfSwr(read), (milestone) => projectMilestoneViewOf(t, format, milestone)),
                placeholder: PROJECT_MILESTONE_PLACEHOLDER,
                slotLabels: useSlotLabels()(t("empty")),
                isNotFound: isProjectMissing(read.error),
                isLocked: isProjectPremiumRequired(read.error),
                labels,
                table: {
                    legend: t("milestone.legend"),
                    noLesson: t("milestone.noLesson"),
                    columns: { state: t("milestone.col.state"), lesson: t("milestone.col.lesson") },
                    conceptsEmpty: t("milestone.conceptsEmpty"),
                    openEvidence: t("milestone.openEvidence"),
                    failingChip: t("milestone.failingChip"),
                    detailsLabel: t("milestone.detailsLabel"),
                    fallbackTitle: t("milestone.fallbackTitle"),
                    howSummary: t("milestone.howSummary"),
                    runsSummary,
                },
                alert:
                    first === undefined
                        ? undefined
                        : {
                              title:
                                  failing.length === 1
                                      ? t("milestone.failingOne", { concept: first.label })
                                      : t("milestone.failingMany", { count: failing.length }),
                              description: failingTextOf(failing, t("milestone.questionLabel")),
                              conceptId: first.id,
                          },
                conceptHrefs: Object.fromEntries(
                    (read.data?.concepts ?? []).map((concept) => [
                        concept.id,
                        projectConceptPath(props.projectId, props.milestoneId, concept.id),
                    ]),
                ),
            }}
            on={{ retry: () => void read.mutate(), openPlans: () => router.push(labels.plansHref) }}
        />
    )
}
