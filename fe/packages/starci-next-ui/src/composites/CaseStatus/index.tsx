import { Badge, Icon, Text } from "@starci/grammar/common"
import { LockGlyph } from "../../leaves/Icon"
import type { CourseCaseStatus } from "../CourseCaseLoop/types"

/** The state of a case that has run, as Grammar's chip reads it. */
const STATE = { green: "done", red: "error", error: "error" } as const

/** Where the learner stands in one case, and its words. */
type CaseStatusProps = { readonly status: CourseCaseStatus; readonly label: string }

/** The state of a lab case: a chip once it has run, plain muted words before, with a lock while the case is locked. */
export const CaseStatus = (props: CaseStatusProps) => {
    if (props.status === "locked") {
        return (
            <Text tone="muted" startContent={<Icon source={LockGlyph} usage="text" />}>
                {props.label}
            </Text>
        )
    }
    if (props.status === "open") return <Text tone="muted">{props.label}</Text>
    return <Badge state={STATE[props.status]}>{props.label}</Badge>
}
