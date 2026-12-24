import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { PathsChoose } from "@/components/blocks/PathsChoose"
import type { ReactElement } from "react"

/** The document title of the goal screen, from the catalog of the requested locale. */
export const pathsChooseMetadata = async (): Promise<Metadata> => {
    const t = await getTranslations("app.paths")
    return { title: t("pageTitle") }
}

/** The query value the route hands the goal page. */
type PathsChoosePageProps = {
    readonly path: string | ReadonlyArray<string> | undefined
}

/** The goal page: a server owner that mounts the block that reads the outcome paths, open on the path the address names. */
export const PathsChoosePage = (props: PathsChoosePageProps): ReactElement =>
    typeof props.path === "string" ? <PathsChoose openPathId={props.path} /> : <PathsChoose />
