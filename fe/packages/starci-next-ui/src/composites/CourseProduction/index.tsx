import { CopyField, IconTile, Section, Stack, SurfaceCard, Text } from "@starci/grammar/common"
import { ITEM_TILE, ProjectsGlyph } from "../../leaves/Icon"
import { ItemLines } from "../ItemLines"
import { NarrationText, narrationTermsOf } from "../Narration"
import { Links, techNameOf, Variants } from "./parts"
import type { CourseProductionLabels, CourseProductionStandardView, CourseProductionView } from "./types"

export type {
    CourseProductionLabels,
    CourseProductionLinkView,
    CourseProductionRepoView,
    CourseProductionStandardView,
    CourseProductionVariantView,
    CourseProductionView,
} from "./types"

type CourseProductionProps = {
    readonly view: CourseProductionView
    readonly labels: CourseProductionLabels
}

type StandardProps = {
    readonly standard: CourseProductionStandardView
    readonly labels: CourseProductionLabels
}

const Standard = (props: StandardProps) => {
    const { standard, labels } = props
    return (
        <SurfaceCard
            label={labels.standardTitle}
            headingLevel={3}
            labelEnd={
                standard.lang === "" || (standard.variants ?? []).length > 0 ? undefined : (
                    <Text tone="muted">{standard.lang}</Text>
                )
            }
        >
            <Stack gap="section">
                <Stack gap="identity">
                    <Text as="p" isStrong>
                        {standard.name}
                    </Text>
                    {standard.meta === "" ? null : (
                        <Text as="p" role="caption" tone="muted">
                            {standard.meta}
                        </Text>
                    )}
                </Stack>
                <Text as="p">{standard.note}</Text>
                {(standard.variants ?? []).length === 0 ? null : (
                    <Variants variants={standard.variants ?? []} label={labels.variantsLabel} soon={labels.soon} />
                )}
                {(standard.stack ?? []).length === 0 ? null : (
                    <Stack gap="inline">
                        <Text as="p" role="label.item">
                            {labels.stackLabel}
                        </Text>
                        <Text as="p">{(standard.stack ?? []).map((icon) => techNameOf(icon)).join(" · ")}</Text>
                    </Stack>
                )}
                {(standard.libs ?? []).length === 0 ? null : (
                    <Text as="p" role="caption" tone="muted">
                        {`${labels.libsLabel}: ${(standard.libs ?? []).join(" · ")}`}
                    </Text>
                )}
                {standard.command === "" ? null : (
                    <CopyField
                        label={labels.commandLabel}
                        value={standard.command}
                        copyLabel={labels.copy}
                        copiedLabel={labels.copied}
                        copyErrorLabel={labels.copyFailed}
                    />
                )}
                {standard.link === undefined ? null : (
                    <Links links={[standard.link]} externalHint={labels.externalHint} />
                )}
            </Stack>
        </SurfaceCard>
    )
}

/**
 * The second half of the submit page, shown once the learner's code passed: the repos to compare with. First the StarCi standard with the command that
 * fetches it, then the public repos that run the same idea for real users, each one the essence and a few sentences on how it is like or
 * unlike the learner's code, then what the learner did that none of them ships. No code and no diff stands on the page: the code is in
 * the repos (lessons.md §7, owner 2026-11-28).
 */
export const CourseProduction = (props: CourseProductionProps) => {
    const { view, labels } = props
    return (
        // The repos are one section of the submit page, headed like every section of a lesson (title.section 16 / 500, its lead a
        // body line opening it; lessons.md "Type scale"): its parts are the section's sub-sections, one level deeper.
        <Stack gap="section">
            <Section title={labels.title} headingLevel={2}>
                <Text as="p" tone="muted">
                    {labels.lead}
                </Text>
            </Section>
            {view.standard === undefined ? null : <Standard standard={view.standard} labels={labels} />}
            <Section title={labels.reposTitle} headingLevel={3}>
                <Text as="p" role="caption" tone="muted">
                    {labels.reposNote}
                </Text>
                {view.repos.length === 0 ? (
                    <Text as="p" tone="muted">
                        {labels.reposEmpty}
                    </Text>
                ) : (
                    <ItemLines
                        lines={view.repos.map((repo) => ({
                            id: repo.id,
                            mark: <IconTile source={ProjectsGlyph} tone="neutral" {...ITEM_TILE} />,
                            title: repo.name,
                            detail: (
                                <Stack gap="identity">
                                    <Text as="p" tone="muted">
                                        {repo.note}
                                    </Text>
                                    <Text as="p" role="caption" tone="muted">
                                        {repo.meta}
                                    </Text>
                                    <Links links={repo.links} externalHint={labels.externalHint} />
                                </Stack>
                            ),
                        }))}
                    />
                )}
            </Section>
            {view.beyond === "" ? null : (
                <Section title={labels.beyondTitle} headingLevel={3}>
                    <Text as="p">
                        <NarrationText
                            text={view.beyond}
                            terms={narrationTermsOf([view.beyond], view.terms)[0] ?? []}
                        />
                    </Text>
                </Section>
            )}
        </Stack>
    )
}
