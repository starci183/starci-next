import { Alert, Section, Stack, Sublabel, Text } from "@starci/grammar/common"
import { NarrationText } from "../Narration"
import { CaseBlock, FindingRow, PathsTable, VerdictLine } from "./parts"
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

/** Main column of the dev-only Audit tab: paths table, page verdicts, cases, top findings and grouped findings. */
export const CourseAudit = (props: CourseAuditProps) => {
    const { view, labels } = props
    const isLoading = props.isLoading === true
    if (!view.isAudited) {
        return (
            <Stack gap="region" measure="reading">
                <Alert tone="informative" title={labels.emptyTitle} description={labels.emptyText} />
            </Stack>
        )
    }
    return (
        <Stack gap="region" measure="reading">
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
            {view.cases.length === 0 ? null : (
                <Section title={labels.casesTitle} headingLevel={2}>
                    <Stack gap="inline">
                        {view.cases.map((item) => (
                            <CaseBlock key={item.id} item={item} labels={labels} isLoading={isLoading} />
                        ))}
                    </Stack>
                </Section>
            )}
            {view.top.length === 0 ? null : (
                <Section title={labels.topTitle} headingLevel={2}>
                    <Stack gap="inline">
                        {view.top.map((finding) => (
                            <FindingRow key={finding.id} finding={finding} labels={labels} withPage />
                        ))}
                    </Stack>
                </Section>
            )}
            <Section title={labels.allTitle} headingLevel={2}>
                {view.groups.length === 0 ? (
                    <Text as="p" tone="muted">{labels.findingsEmpty}</Text>
                ) : (
                    <Stack gap="inline">
                        {view.groups.map((group) => (
                            <Stack key={group.id} gap="identity">
                                <Sublabel>{group.title}</Sublabel>
                                {group.findings.map((finding) => (
                                    <FindingRow
                                        key={finding.id}
                                        finding={finding}
                                        labels={labels}
                                        withPage={false}
                                    />
                                ))}
                            </Stack>
                        ))}
                    </Stack>
                )}
            </Section>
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
            <Section
                kind="list"
                layout="keyValue"
                title={view.title}
                headingLevel={2}
                isLoading={isLoading}
                empty=""
                items={view.facts.map((fact) => ({ id: fact.id, title: fact.label, value: fact.value }))}
            />
            {view.reader === "" ? null : (
                <Section title={view.readerTitle} headingLevel={3}>
                    <Text as="p">
                        <NarrationText text={view.reader} />
                    </Text>
                </Section>
            )}
            {view.prerequisites.length === 0 ? null : (
                <Section
                    kind="list"
                    title={view.prerequisitesTitle}
                    headingLevel={3}
                    isLoading={isLoading}
                    empty=""
                    items={view.prerequisites.map((each) => ({
                        id: each,
                        title: each.replaceAll("`", ""),
                        titleContent: <NarrationText text={each} />,
                    }))}
                />
            )}
        </Stack>
    )
}
