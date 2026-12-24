import { Accordion, DescriptionList, Section, Stack, type AccordionItem } from "@starci/grammar/common"

/** One fact of the architecture: its name and its value (`Kieu` · `Microservices, moi service mot database rieng`). */
export type CourseArchitectureFactView = {
    readonly id: string
    readonly label: string
    readonly value: string
}

/** One running part of the lab: a service (`Order Service`, `:4001 · Express · database orders`) or a dependency (`PostgreSQL`). */
export type CourseArchitecturePartView = {
    readonly id: string
    readonly title: string
    readonly description: string
}

/**
 * What the rail of the Architecture page shows: the system itself,
 * never the lab card again (the intro already has it): its kind and how its parts talk, then the services and what runs under them.
 */
export type CourseArchitectureRailView = {
    readonly title: string
    readonly facts: ReadonlyArray<CourseArchitectureFactView>
    readonly servicesTitle: string
    readonly services: ReadonlyArray<CourseArchitecturePartView>
    readonly depsTitle: string
    readonly deps: ReadonlyArray<CourseArchitecturePartView>
}

type CourseFactsProps = {
    readonly title: string
    readonly facts: ReadonlyArray<CourseArchitectureFactView>
    readonly isLoading: boolean
}

/** The facts of a page's rail, only read: a titled list of names and values on the page ground. */
export const CourseFacts = (props: CourseFactsProps) => (
    <Section title={props.title} headingLevel={2} isLoading={props.isLoading}>
        <DescriptionList isDivided items={props.facts.map((fact) => ({ id: fact.id, term: fact.label, description: fact.value }))} />
    </Section>
)

/** What the rail needs: its view and the loading flag. */
type CourseArchitectureRailProps = {
    readonly view: CourseArchitectureRailView
    readonly isLoading?: boolean
}

/** One closed row of the rail: what it holds, their names as the answer, then each with its line. */
const partsItemOf = (id: string, title: string, parts: ReadonlyArray<CourseArchitecturePartView>): AccordionItem => ({
    id,
    title,
    summary: parts.map((part) => part.title).join(", "),
    content: (
        <Section ariaLabel={title}>
            <DescriptionList isDivided items={parts.map((part) => ({ id: part.id, term: part.title, description: part.description }))} />
        </Section>
    ),
})

/**
 * COMPOSITE - the rail of the Architecture page: the facts of the system on the ground (kind, how the parts talk, language and where it
 * runs), then the services and the infrastructure, each folded behind its names because the diagram beside them already draws them.
 */
export const CourseArchitectureRail = (props: CourseArchitectureRailProps) => {
    const { view } = props
    const isLoading = props.isLoading === true
    return (
        <Stack gap="section">
            <CourseFacts title={view.title} facts={view.facts} isLoading={isLoading} />
            {isLoading ? null : (
                <Accordion
                    label={view.title}
                    headingLevel={3}
                    allowsMultipleExpanded
                    items={[
                        partsItemOf("services", view.servicesTitle, view.services),
                        ...(view.deps.length === 0 ? [] : [partsItemOf("deps", view.depsTitle, view.deps)]),
                    ]}
                />
            )}
        </Stack>
    )
}
