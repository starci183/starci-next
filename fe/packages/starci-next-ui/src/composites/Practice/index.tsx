import { Alert, Button, Cluster, EmptyNotice, Section, Stack, Text } from "@starci/grammar/common"
import { PracticeGlyph } from "../../leaves/Icon"
import { RichMarkdown } from "../RichMarkdown"
import type { PracticeSolveBaseProps } from "./types"

export type { PracticeSolveBaseProps, PracticeSolveView } from "./types"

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
    if (!props.isLoading && state.submissionsStatus === "failed") {
        return (
            <Section title={labels.submissionsTitle} headingLevel={2}>
                <EmptyNotice
                    isError
                    message={labels.submissionsFailed}
                    actionLabel={labels.retry}
                    onAction={props.screen.on.retrySubmissions}
                />
            </Section>
        )
    }
    return (
        <Section
            kind="list"
            title={labels.submissionsTitle}
            headingLevel={2}
            isLoading={props.isLoading || state.submissionsStatus === "loading"}
            items={state.submissions.map((row) => ({
                id: row.id,
                title: row.title,
                description: row.meta,
                badges: [{ label: row.verdict, state: row.state }],
            }))}
            empty={
                <EmptyNotice
                    media={{ icon: PracticeGlyph }}
                    message={labels.submissionsEmpty}
                    actionVariant="border"
                    actionLabel={labels.submissionsStart}
                    onAction={() => {
                        props.screen.on.selectTab("problem")
                    }}
                />
            }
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
                        <Text>{labels.solutionText}</Text>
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
                        {state.isSolutionCounted ? null : (
                            <Text role="caption" tone="muted">
                                {labels.solutionSeenNote}
                            </Text>
                        )}
                        <RichMarkdown
                            source={state.solution}
                            labels={{
                                diagram: labels.diagram,
                                diagramError: labels.diagramError,
                                copy: labels.copy,
                                copied: labels.copied,
                                copyError: labels.copyError,
                            }}
                        />
                    </>
                )}
                {state.isSolutionFailed ? <Alert tone="negative" title={labels.solutionFailed} /> : null}
            </Stack>
        </Section>
    )
}
