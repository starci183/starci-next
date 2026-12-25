import type { ReactElement, ReactNode } from "react"
import { COMPACT_ONLY_CLASS_NAME, WIDE_ONLY_CLASS_NAME } from "./classNames"

/** The two drawings of one place; the one left out shows nothing at its width. */
type WidthSlotProps = {
    readonly wide?: ReactNode
    readonly compact?: ReactNode
}

/** One place drawn in two ways by width. Both are rendered and the stylesheet shows one, so the server and the browser agree. */
export const WidthSlot = (props: WidthSlotProps): ReactElement => (
    <>
        {props.compact === undefined ? null : <div className={COMPACT_ONLY_CLASS_NAME}>{props.compact}</div>}
        {props.wide === undefined ? null : <div className={WIDE_ONLY_CLASS_NAME}>{props.wide}</div>}
    </>
)
