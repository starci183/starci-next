"use client"

import { EmptyNotice, Page } from "@starci/grammar/common"
import { readFailureOf } from "@starci/next-data"
import { useTranslations } from "next-intl"
import { useProjectsAccess, type ProjectsAccess } from "@/hooks/projects"
import { Fragment, type ReactNode } from "react"

/** Client gate input: the routed Projects page body and the locked-state pitch. */
type ProjectsGateProps = {
    readonly children: ReactNode
    readonly locked: ReactNode
}

/** The words of an entitlement read that failed. */
type GateWords = { readonly title: string; readonly failed: string; readonly retry: string }

/** What the pure renderer draws from. */
type GateViewProps = ProjectsGateProps & { readonly access: ProjectsAccess; readonly words: GateWords }

/** Pure renderer for the Projects subscription gate. */
const GateView = (props: GateViewProps) => {
    const { slot } = props.access
    if ("items" in slot) return <Fragment key="gate">{slot.items ? props.children : props.locked}</Fragment>
    if (!("isError" in slot)) return <Page isLoading>{null}</Page>
    return (
        <Page measure="reading" header={{ breadcrumbs: "root", title: props.words.title }}>
            <EmptyNotice
                scope="page"
                isError
                reason={readFailureOf(props.access.error)}
                message={props.words.failed}
                actionLabel={props.words.retry}
                onAction={props.access.retry}
            />
        </Page>
    )
}

/**
 * The client gate of every Projects screen. Projects are subscription only: a Premium subscriber gets the routed screen, anyone else gets
 * the pitch with the subscribe action, never a reduced tool. The back end refuses the same doors; this provider only words them.
 */
export const ProjectsGate = (props: ProjectsGateProps) => {
    const t = useTranslations("app.projects")
    const access = useProjectsAccess()
    const words = { title: t("pageTitle"), failed: t("gate.failed"), retry: t("gate.retry") }
    return (
        <GateView access={access} words={words} locked={props.locked}>
            {props.children}
        </GateView>
    )
}
