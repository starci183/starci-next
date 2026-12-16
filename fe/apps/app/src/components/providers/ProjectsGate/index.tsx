"use client"

import { Page } from "@starci/grammar/common"
import { useProjectsAccess } from "@/hooks/projects"
import type { ReactNode } from "react"

/** Client gate input: the routed Projects page body and the locked-state pitch. */
type ProjectsGateProps = {
    readonly children: ReactNode
    readonly locked: ReactNode
}

/** Pure renderer for the Projects subscription gate. */
const renderProjectsGate = (
    access: "loading" | "locked" | "open",
    children: ReactNode,
    locked: ReactNode,
): ReactNode => {
    let body: ReactNode = <Page isLoading>{null}</Page>
    if (access === "open") body = children
    else if (access === "locked") body = locked
    return body
}

/**
 * The client gate of every Projects screen. Projects are subscription only: a Premium subscriber gets the routed screen, anyone else gets
 * the pitch with the subscribe action, never a reduced tool. The back end refuses the same doors; this provider only words them.
 */
export const ProjectsGate = (props: ProjectsGateProps): ReactNode =>
    renderProjectsGate(useProjectsAccess(), props.children, props.locked)
