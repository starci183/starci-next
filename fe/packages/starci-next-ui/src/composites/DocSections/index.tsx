import type { ComponentProps, ReactNode } from "react"
import { Section, Stack } from "@starci/grammar/common"
import { RichMarkdown } from "../RichMarkdown"

/** One anchored part of an article: its heading and its markdown. */
export interface DocSection {
    readonly id: string
    readonly title: string
    readonly markdown: string
}

type DocSectionsProps = {
    readonly sections: readonly DocSection[]
    readonly labels: NonNullable<ComponentProps<typeof RichMarkdown>["labels"]>
    readonly isLoading: boolean
    /** What stands above the first section. */
    readonly lead?: ReactNode
    /** What stands under the last one. */
    readonly after?: ReactNode
}

/** The sections of an article on the ground, each a heading the outline can jump to. */
export const DocSections = (props: DocSectionsProps) => (
    <Stack gap="region">
        {props.lead}
        {props.sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title} headingLevel={2} isLoading={props.isLoading}>
                <RichMarkdown source={section.markdown} labels={props.labels} isLoading={props.isLoading} />
            </Section>
        ))}
        {props.after}
    </Stack>
)
