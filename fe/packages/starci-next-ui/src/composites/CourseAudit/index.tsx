import { Alert, EmptyNotice, Section, Stack, Text } from "@starci/grammar/common"
import { EssentialsGlyph } from "../../leaves/Icon"
import { CourseFacts } from "../CourseArchitectureRail"
import { NarrationText } from "../Narration"
import { AllFindings, Cases, FindingRow, PathsTable, VerdictLine } from "./parts"
import type { CourseAuditLabels, CourseAuditRailView, CourseAuditView } from "./types"

export type {
    CourseAuditCaseView,
    CourseAuditExpectedView,
    CourseAuditFactView,
    CourseAuditFindingGroupView,
    CourseAuditFindingView,
    CourseAuditImpact,
    CourseAuditLabels,
    CourseAuditPathView,
    CourseAuditRailView,
    CourseAuditVerdict,
    CourseAuditVerdictView,
    CourseAuditView,
} from "./types"

type CourseAuditProps = {
    readonly view: CourseAuditView
    readonly labels: CourseAuditLabels
    readonly isLoading?: boolean
}

/**
 * Main column of the dev-only Audit tab: the findings to mend first, the paths table and the page verdicts in the open; each case in full
 * (its closed row naming its warnings) folded, and every finding by page folded when some finding is not in the first list.
 */
export const CourseAudit = (props: CourseAuditProps) => {
    const { view, labels } = props
    const isLoading = props.isLoading === true
    if (!view.isAudited) {
        return (
            <Stack gap="region" measure="reading">
                <EmptyNotice
                    media={{ icon: EssentialsGlyph }}
                    message={labels.emptyTitle}
                    description={labels.emptyText}
                />
            </Stack>
        )
    }
    const [firstTop, ...restTop] = view.top
    // When every finding is ranked, the list by page would count the same ones again (each ranked row already names its page).
    const topIds = new Set(view.top.map((finding) => finding.id))
    const isAllRanked =
        view.groups.length > 0 &&
        view.groups.every((group) => group.findings.every((finding) => topIds.has(finding.id)))
    const warnings = view.cases.flatMap((item) =>
        item.warnings.map((warning) => ({
            id: `${item.id}-${warning.id}`,
            line: `${item.title}: ${warning.title}. ${warning.text}`,
        })),
    )
    return (
        <Stack gap="region" measure="reading">
            {warnings.length === 0 ? null : (
                <Alert
                    tone="cautionary"
                    title={labels.warningsTitle}
                    description={
                        <Stack gap="identity">
                            {warnings.map((warning) => (
                                <Text key={warning.id} as="p">
                                    <NarrationText text={warning.line} />
                                </Text>
                            ))}
                        </Stack>
                    }
                />
            )}
            {firstTop === undefined ? null : (
                // The findings are groups of their own: they stand a section step apart, the first under the heading.
                <Stack gap="section">
                    <Section title={labels.topTitle} headingLevel={2}>
                        <FindingRow finding={firstTop} labels={labels} withPage />
                    </Section>
                    {restTop.map((finding) => (
                        <FindingRow key={finding.id} finding={finding} labels={labels} withPage />
                    ))}
                </Stack>
            )}
            {view.paths.length === 0 ? null : (
                <Section title={labels.pathsTitle} headingLevel={2} isLoading={isLoading}>
                    <PathsTable paths={view.paths} labels={labels} isLoading={isLoading} />
                </Section>
            )}
            <Section title={labels.pagesTitle} headingLevel={2} isLoading={isLoading}>
                <Stack gap="inline">
                    {view.pages.map((line) => (
                        <VerdictLine key={line.id} line={line} isLoading={isLoading} />
                    ))}
                </Stack>
            </Section>
            {view.cases.length === 0 ? null : <Cases cases={view.cases} labels={labels} isLoading={isLoading} />}
            {isAllRanked ? null : <AllFindings groups={view.groups} labels={labels} />}
        </Stack>
    )
}

type CourseAuditRailProps = { readonly view: CourseAuditRailView; readonly isLoading?: boolean }

/** Rail of the Audit tab: key-value summary facts, reader persona, and prerequisites. */
export const CourseAuditRail = (props: CourseAuditRailProps) => {
    const { view } = props
    const isLoading = props.isLoading === true
    return (
        <Stack gap="section">
            <CourseFacts title={view.title} facts={view.facts} isLoading={isLoading} />
            {view.reader === "" ? null : (
                <Section title={view.readerTitle} headingLevel={3}>
                    <Text as="p">
                        <NarrationText text={view.reader} />
                    </Text>
                </Section>
            )}
            {view.prerequisites.length === 0 ? null : (
                <Section title={view.prerequisitesTitle} headingLevel={3}>
                    <Stack gap="identity">
                        {view.prerequisites.map((each) => (
                            <Text key={each} as="p">
                                <NarrationText text={each} />
                            </Text>
                        ))}
                    </Stack>
                </Section>
            )}
        </Stack>
    )
}
