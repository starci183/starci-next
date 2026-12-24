import type { ReactNode, ReactElement } from "react"
import { PublicLayout } from "@/features/layouts/PublicLayout"

type LayoutProps = { readonly children: ReactNode }

/** The public pages' layout slot: the public chrome around the routed page. */
const Layout = (props: LayoutProps): ReactElement => <PublicLayout content={props.children} />

export default Layout
