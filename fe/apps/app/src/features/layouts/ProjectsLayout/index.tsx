"use client"

import { Page } from "@starci/grammar/common"
import { ProjectsPitch } from "@/components/blocks/ProjectsPitch"
import { useProjectsAccess } from "@/hooks/projects"
import type { ReactNode } from "react"

/** Framework-layout boundary input: the routed Projects page body and nothing else. */
type ProjectsLayoutProps = { readonly content: ReactNode }

/**
 * The gate of every Projects screen. Projects are subscription only: a Premium subscriber gets the routed screen, anyone else gets the
 * pitch with the subscribe action, never a reduced tool. The back end refuses the same doors; this layout only words them.
 */
export const ProjectsLayout = (props: ProjectsLayoutProps): ReactNode => {
    const access = useProjectsAccess()
    let body: ReactNode = <Page isLoading>{null}</Page>
    if (access === "open") body = props.content
    else if (access === "locked") body = <ProjectsPitch />
    return body
}
