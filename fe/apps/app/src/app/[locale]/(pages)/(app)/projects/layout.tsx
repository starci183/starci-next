import type { ReactNode, ReactElement } from "react"
import { ProjectsGate } from "@/components/providers/ProjectsGate"
import { ProjectsLayout } from "@/features/layouts/ProjectsLayout"

type LayoutProps = { readonly children: ReactNode }

/** The Projects section's layout slot: the subscription gate around every Projects screen. */
const Layout = (props: LayoutProps): ReactElement => (
    <ProjectsGate locked={<ProjectsLayout />}>{props.children}</ProjectsGate>
)

export default Layout
