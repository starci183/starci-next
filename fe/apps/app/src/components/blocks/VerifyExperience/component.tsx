import { Alert, DescriptionList, Page, Section, Stack, Text, type PageHeaderContent } from "@starci/grammar/common"
import { NotFoundNotice, SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

interface VerificationFact {
    readonly term: string
    /** What the fact says, one line for each: a proof has its own. */
    readonly lines: ReadonlyArray<string>
}

/** The verification as it is drawn: verified or revoked, the signed line and the public facts. */
export type VerificationScreenView = {
    readonly isRevoked: boolean
    readonly title: string
    readonly sub: string
    readonly line: string
    readonly facts: ReadonlyArray<VerificationFact>
}

/** The view SlotView is handed for its loading branch. */
export const VERIFICATION_PLACEHOLDER: VerificationScreenView = {
    isRevoked: false,
    title: "\u00a0".repeat(30),
    sub: "\u00a0".repeat(60),
    line: "\u00a0".repeat(60),
    facts: [1, 2, 3].map((size) => ({ term: "\u00a0".repeat(size + 6), lines: ["\u00a0".repeat(30)] })),
}

interface VerifyExperienceData {
    readonly slot: DataSlot<VerificationScreenView>
    readonly placeholder: VerificationScreenView
    readonly slotLabels: SlotLabels
    readonly note: string
    readonly factsTitle: string
    readonly notFoundTitle: string
    readonly notFoundDescription: string
    readonly homeLabel: string
    readonly homeHref: string
    readonly staticsBaseUrl: string
}

interface VerifyExperienceHandlers {
    readonly retry: () => void
}

/** Props for {@link VerifyExperienceBase}. */
export type VerifyExperienceBaseProps = {
    readonly shape: "read" | "notFound"
    readonly props: VerifyExperienceData
    readonly on: VerifyExperienceHandlers
}

/** Draws the public verification of one CV line for a recruiter: Verified by StarCi or Revoked, the line, and public facts. */
export const VerifyExperienceBase = (props: VerifyExperienceBaseProps) => {
    const { slot, placeholder } = props.props
    // A code that was not read has no line to head the page: its notice says what happened.
    const { isLoading: isReading, header } = slotFrameOf<VerificationScreenView, PageHeaderContent | undefined>(
        slot,
        placeholder,
        { header: (view) => ({ title: view.line, titleScale: "standard" }), headerFallback: undefined },
    )
    return (
        <Page measure="reading" isLoading={isReading} {...(header === undefined ? {} : { header })}>
            {props.shape === "notFound" ? (
                <NotFoundNotice
                    title={props.props.notFoundTitle}
                    description={props.props.notFoundDescription}
                    homeLabel={props.props.homeLabel}
                    homeHref={props.props.homeHref}
                    staticsBaseUrl={props.props.staticsBaseUrl}
                />
            ) : (
                <SlotView
                    scope="page"
                    slot={props.props.slot}
                    placeholder={props.props.placeholder}
                    labels={props.props.slotLabels}
                    onRetry={props.on.retry}
                    render={(view, isLoading) => (
                        <Stack gap="section">
                            <Alert
                                tone={view.isRevoked ? "negative" : "affirmative"}
                                isLoading={isLoading}
                                title={view.title}
                                description={view.sub}
                            />
                            <Section title={props.props.factsTitle} headingLevel={2} isLoading={isLoading}>
                                <DescriptionList
                                    isDivided
                                    isLoading={isLoading}
                                    items={view.facts.map((fact) => ({
                                        id: fact.term,
                                        term: fact.term,
                                        description: (
                                            <Stack gap="identity">
                                                {fact.lines.map((line) => (
                                                    <Text key={line}>{line}</Text>
                                                ))}
                                            </Stack>
                                        ),
                                    }))}
                                />
                            </Section>
                            <Text tone="muted" isLoading={isLoading}>
                                {props.props.note}
                            </Text>
                        </Stack>
                    )}
                />
            )}
        </Page>
    )
}
