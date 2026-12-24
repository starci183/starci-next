import { Icon, InlineStatus, Text } from "@starci/grammar/common"
import { LockGlyph } from "../../leaves/Icon"
import type { CourseCaseStatus } from "../CourseCaseLoop/types"

/** The state of a case as Grammar's mark reads it; a locked case has no run, so it carries the lock instead. */
const STATE = { green: "done", red: "error", error: "error", open: "notRun" } as const

/** Where the learner stands in one case, and its words. */
type CaseStatusProps = { readonly status: CourseCaseStatus; readonly label: string }

/** The state of a lab case in words with its mark: a lock while the case is locked, else the mark of its last run. */
export const CaseStatus = (props: CaseStatusProps) =>
    props.status === "locked" ? (
        <Text tone="muted" startContent={<Icon source={LockGlyph} usage="text" />}>
            {props.label}
        </Text>
    ) : (
        <InlineStatus state={STATE[props.status]} label={props.label} />
    )
