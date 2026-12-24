import { Section, Stepper, type StepperStepState } from "@starci/grammar/common"
import type { ReactElement } from "react"

/** What the checklist needs: its words, how many steps are done and the button of the first one while none is. */
type ConnectStepsProps = {
    readonly title: string
    readonly note: string
    readonly steps: ReadonlyArray<string>
    readonly doneCount: number
    readonly firstAction: ReactElement
}

/** The state of a step: the first one not done is the current one. */
const stepStateOf = (index: number, doneCount: number): StepperStepState => {
    if (index < doneCount) return "complete"
    return index === doneCount ? "current" : "upcoming"
}

/** The steps to the first signed run of a project, the one the learner is on marked; the first carries its button while it is the current one. */
export const ConnectSteps = (props: ConnectStepsProps) => (
    <Section title={props.title} headingLevel={2} caption={props.note}>
        <Stepper
            label={props.title}
            currentStepId={`step-${props.doneCount}`}
            // across, a phone names only the current step; down, every step keeps its name
            orientation="vertical"
            steps={props.steps.map((label, index) => ({
                id: `step-${index}`,
                label,
                state: stepStateOf(index, props.doneCount),
                ...(index === 0 && props.doneCount === 0 ? { action: props.firstAction } : {}),
            }))}
        />
    </Section>
)
