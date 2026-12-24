import { PathsChoosePage } from "@/features/pages/PathsChoosePage"
import type { ReactElement } from "react"

/** The document title of this page, from the catalog of the requested locale. */
export { pathsChooseMetadata as generateMetadata } from "@/features/pages/PathsChoosePage"

/** The goal route framework inputs: the query that opens the screen on one path. */
type PageProps = {
    readonly searchParams: Promise<Readonly<Record<string, string | ReadonlyArray<string> | undefined>>>
}

/** The goal page slot: it mounts the outcome path picker and nothing else. */
const Page = async (props: PageProps): Promise<ReactElement> => {
    const { path } = await props.searchParams
    return <PathsChoosePage path={path} />
}

export default Page
