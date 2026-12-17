import { Alert, Badge, Button, Cluster, Section, Stack } from "@starci/grammar/common"
import { RichMarkdown } from "../RichMarkdown"
import type { PracticeSolveBaseProps } from "./types"

export type {
    PracticeSolveBaseProps,
    PracticeSolveIssue,
    PracticeSolveView,
} from "./types"

interface PracticeSubmissionsTabProps {
    readonly screen: PracticeSolveBaseProps
    readonly isLoading: boolean
}

interface PracticeSolutionTabProps {
    readonly screen: PracticeSolveBaseProps
    readonly isLoading: boolean
}

/** Renders the submissions list tab on the practice solve page. */
export const PracticeSubmissionsTab = (props: PracticeSubmissionsTabProps) => {
    const { labels, state } = props.screen.props
    return (
        <Section
            kind="list"
            title={labels.submissionsTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            items={state.submissions.map((row) => ({
                id: row.id,
                title: row.title,
                description: row.meta,
                badges: [{ label: row.verdict, tone: row.isAccepted ? ("success" as const) : ("danger" as const) }],
            }))}
            empty={labels.submissionsEmpty}
            {...(state.hasMoreSubmissions
                ? {
                      action: (
                          <Button
                              variant="border"
                              isPending={state.isLoadingMoreSubmissions}
                              onPress={props.screen.on.moreSubmissions}
                          >
                              {labels.submissionsMore}
                          </Button>
                      ),
                  }
                : {})}
        />
    )
}

/** Renders the reference solution tab on the practice solve page. */
export const PracticeSolutionTab = (props: PracticeSolutionTabProps) => {
    const { labels, state } = props.screen.props
    return (
        <Section title={labels.solutionTitle} headingLevel={2} isLoading={props.isLoading}>
            <Stack gap="inline">
                {state.solution === null ? (
                    <>
                        <Alert tone="neutral" title={labels.solutionText} />
                        <Cluster gap="identity">
                            <Button
                                variant="border"
                                isPending={state.isSolutionPending}
                                onPress={props.screen.on.openSolution}
                            >
                                {labels.solutionAction}
                            </Button>
                        </Cluster>
                    </>
                ) : (
                    <>
                        <Badge tone="muted">{labels.solutionSeenNote}</Badge>
                        <RichMarkdown
                            source={state.solution}
                            labels={{ diagram: labels.diagram, diagramError: labels.diagramError }}
                        />
                    </>
                )}
                {state.isSolutionFailed ? <Alert tone="negative" title={labels.solutionFailed} /> : null}
            </Stack>
        </Section>
    )
}
