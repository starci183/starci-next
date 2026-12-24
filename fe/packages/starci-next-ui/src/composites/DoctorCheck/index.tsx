import { Alert, CopyField } from "@starci/grammar/common"

/** One failing check: what is wrong, how it stands and, when there is one, the way to its fix. */
export interface DoctorCheckProbe {
    readonly id: string
    /** The condition said as a verdict ("not met: <condition>"), so its name never reads as a fact. */
    readonly headline: string
    readonly detail: string
    readonly fixHref: string
    readonly fixLabel: string
}

interface DoctorCheckLabels {
    readonly doctorCommandLabel: string
    readonly doctorCommandDescription: string
}

interface DoctorCheckCopy {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
}

type DoctorCheckProps = {
    readonly failing: readonly DoctorCheckProbe[]
    /** The command that runs the check again. */
    readonly command: string
    readonly labels: DoctorCheckLabels
    readonly copy: DoctorCheckCopy
    readonly isLoading: boolean
}

/** What the last check found wrong, each with its fix, then the command that checks again. */
export const DoctorCheck = (props: DoctorCheckProps) => (
    <>
        {props.failing.map((probe) => (
            <Alert
                key={probe.id}
                tone="negative"
                urgency="polite"
                title={probe.headline}
                {...(probe.detail === "" ? {} : { description: probe.detail })}
                isLoading={props.isLoading}
                {...(probe.fixHref === "" ? {} : { action: { label: probe.fixLabel, href: probe.fixHref } })}
            />
        ))}
        <CopyField
            label={props.labels.doctorCommandLabel}
            description={props.labels.doctorCommandDescription}
            value={props.command}
            copyLabel={props.copy.copy}
            copiedLabel={props.copy.copied}
            copyErrorLabel={props.copy.copyError}
            isLoading={props.isLoading}
        />
    </>
)
