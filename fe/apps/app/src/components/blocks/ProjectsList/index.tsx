"use client"

import { useLocale, useTranslations } from "next-intl"
import { projectRowsOf, projectsFiguresOf } from "@/hooks/projects"
import { loadingSlot, mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { type ProjectsRead, useQueryProjectCatalogSwr, useQueryProjectsSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { APP_ROUTES } from "@/modules/routes"
import type { DataSlot } from "@/modules/types"
import { PROJECTS_LIST_PLACEHOLDER, ProjectsListBase, type ProjectsListView } from "./component"

/** The states of the latest CI run a project can be in. */
const CI_STATES = ["none", "passed", "failed"] as const

/** The project name the new-project screen puts in its init command before the learner types one. */
const SAMPLE_NAME = "my-project"

/**
 * The command that adds the `starci/` folder to a repository: the first command line ("$ ...") of the new-project init log, so the
 * list and the new-project screen show one command, with the sample name in place of `{name}`.
 */
const addCommandOf = (raw: unknown): string => {
    const lines = Array.isArray(raw) ? raw.filter((line): line is string => typeof line === "string") : []
    const command = lines.find((line) => line.startsWith("$ ")) ?? ""
    return command.slice(2).replaceAll("{name}", SAMPLE_NAME)
}

/** The connected projects screen: reads the learner's projects and the milestone titles, and words the ribbon, every row and the command that adds the next repo. */
export const ProjectsList = () => {
    const t = useTranslations("app.projects")
    const locale = useLocale()
    const read = useQueryProjectsSwr({ locale })
    const catalog = useQueryProjectCatalogSwr({ locale })
    useDocumentTitle(t("pageTitle"))
    const titles = Object.fromEntries(
        (catalog.data?.milestones ?? []).map((milestone) => [milestone.id, milestone.title]),
    )
    // The milestone names come from the catalog read: a row is drawn once it has arrived, never with the raw milestone code in its place.
    const settled =
        catalog.data === undefined && catalog.error === undefined ? loadingSlot<ProjectsRead>() : slotOfSwr(read)
    const mapped = mapSlot(settled, (projects) => ({
        figures: projectsFiguresOf(projects),
        rows: projectRowsOf(projects, titles, {
            kind: { app: t("kind.app"), agent: t("kind.agent") },
            noMilestone: t("list.noMilestone"),
            ci: Object.fromEntries(CI_STATES.map((state) => [state, t(`list.ci.${state}`)])),
            progress: (proved, count) => t("list.progress", { proved, count }),
        }),
    }))
    const withAlert = mapSlot(mapped, (view): ProjectsListView => {
        const failed = view.rows.filter((row) => row.ciState === "error")
        const first = failed[0]
        if (first === undefined) return view
        return {
            ...view,
            ciAlert: {
                title:
                    failed.length > 3
                        ? t("list.ciFailedMany", { count: failed.length })
                        : t("list.ciFailed", { names: failed.map((row) => row.name).join(", ") }),
                action: t("list.ciFailedOpen", { name: first.name }),
                href: first.href,
            },
        }
    })
    const slot: DataSlot<ProjectsListView> =
        "isEmpty" in withAlert ? { items: { figures: PROJECTS_LIST_PLACEHOLDER.figures, rows: [] } } : withAlert
    return (
        <ProjectsListBase
            props={{
                slot,
                placeholder: PROJECTS_LIST_PLACEHOLDER,
                slotLabels: useSlotLabels()(t("empty")),
                labels: {
                    pageTitle: t("list.title"),
                    pageDescription: t("list.description"),
                    create: t("list.create"),
                    createHref: APP_ROUTES.projectsNew,
                    ribbonLabel: t("list.ribbonLabel"),
                    figures: {
                        proved: t("list.figures.proved"),
                        practising: t("list.figures.practising"),
                        milestones: t("list.figures.milestones"),
                        cv: t("list.figures.cv"),
                    },
                    listLabel: t("list.listLabel"),
                    progressLabel: t("list.progressLabel"),
                    emptyTitle: t("list.emptyTitle"),
                    emptyText: t("list.emptyText"),
                    addTitle: t("list.addTitle"),
                    addText: t("list.addText"),
                    addCommandLabel: t("list.addCommandLabel"),
                    copy: t("list.copy"),
                    copied: t("list.copied"),
                    copyFailed: t("list.copyFailed"),
                    ciFailedText: t("list.ciFailedText"),
                },
                addCommand: addCommandOf(t.raw("new.initLog")),
            }}
            on={{ retry: () => void read.mutate() }}
        />
    )
}
