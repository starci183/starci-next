import type { ReactElement, ReactNode } from "react"
import { EmptyNotice, Stack } from "@starci/grammar/common"

/** Props for {@link MissingNotice}: the words of a thing the back end said is not there, and the way back. */
export type MissingNoticeProps = {
    readonly message: string
    readonly description?: string | undefined
    readonly backLabel: string
    readonly backHref: string
    /** Why there is nothing to draw: the thing is gone (the default) or closed to the viewer. Neither is retried. */
    readonly reason?: "missing" | "forbidden"
    /** Drawn under the notice, e.g. the way to the plans. */
    readonly action?: ReactNode
}

/**
 * The notice drawn in place of a thing that is missing or closed to the viewer: the failed-read mark of its reason and the one way back,
 * never a retry. Alone it takes the whole page; with an extra way under it, it takes only its own height so that way stays in sight.
 */
export const MissingNotice = (props: MissingNoticeProps): ReactElement => {
    const hasAction = props.action !== undefined && props.action !== null
    const notice = (
        <EmptyNotice
            {...(hasAction ? { scope: "region" as const } : { scope: "page" as const })}
            isError
            reason={props.reason ?? "missing"}
            message={props.message}
            {...(props.description === undefined ? {} : { description: props.description })}
            // A closed page's link is the invitation in (sign in, the plans), the page's one primary; a missing thing only has its way back.
            {...(props.reason === "forbidden"
                ? { actionLabel: props.backLabel, actionHref: props.backHref, actionEndArrow: true }
                : { secondary: { label: props.backLabel, href: props.backHref } })}
        />
    )
    if (!hasAction) return notice
    return (
        <Stack gap="row" align="center">
            {notice}
            {props.action}
        </Stack>
    )
}
