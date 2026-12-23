import { Button, DescriptionList, Page, Section, Stack } from "@starci/grammar/common"

/** One titled line of a list of the pitch: the step or the thing Premium opens. */
export type PitchLine = { readonly id: string; readonly title: string; readonly text: string }

/** The fixed words of the pitch. */
export type ProjectsPitchLabels = {
    readonly title: string
    readonly description: string
    readonly subscribe: string
    readonly subscribeHref: string
    readonly premiumNote: string
    readonly stepsTitle: string
    readonly steps: ReadonlyArray<PitchLine>
    readonly includedTitle: string
    readonly included: ReadonlyArray<PitchLine>
}

interface ProjectsPitchData {
    readonly labels: ProjectsPitchLabels
}

/** Props for {@link ProjectsPitchBase}. */
export type ProjectsPitchBaseProps = {
    readonly props: ProjectsPitchData
}

/**
 * Draws the Projects pitch a reader without Premium sees, in one column of reading width: the header with the one Subscribe action, then
 * the three steps from the repo to the CV line and what Premium opens, as words on the ground. No tool is shown in a reduced form.
 */
export const ProjectsPitchBase = (props: ProjectsPitchBaseProps) => {
    const { labels } = props.props
    return (
        <Page
            measure="reading"
            header={{
                breadcrumbs: "root",
                title: labels.title,
                description: labels.description,
                meta: labels.premiumNote,
                actions: (
                    <Button variant="primary" href={labels.subscribeHref}>
                        {labels.subscribe}
                    </Button>
                ),
            }}
        >
            <Stack gap="region">
                {/* Steps that are only read stand bare on the ground: `StepSequence` puts each one in a card of its own. */}
                <Section
                    kind="list"
                    title={labels.stepsTitle}
                    headingLevel={2}
                    items={labels.steps.map((step, index) => ({
                        id: step.id,
                        title: step.title,
                        description: step.text,
                        leading: { step: index + 1 },
                    }))}
                    empty={null}
                />
                <Section title={labels.includedTitle} headingLevel={2}>
                    <DescriptionList
                        items={labels.included.map((each) => ({
                            id: each.id,
                            term: each.title,
                            description: each.text,
                        }))}
                    />
                </Section>
            </Stack>
        </Page>
    )
}
