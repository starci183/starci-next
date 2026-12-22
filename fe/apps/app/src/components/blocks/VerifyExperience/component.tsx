import {
    Alert,
    Button,
    Cluster,
    DescriptionList,
    EmptyNotice,
    Heading,
    Page,
    Section,
    Stack,
    Text,
} from "@starci/grammar/common"
import { BrandLockup, LanguageMenu, SlotView } from "@starci-next/ui"
import type { DataSlot, SlotLabels } from "@/modules/types"

interface VerificationFact {
    readonly term: string
    readonly value: string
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
    facts: [1, 2, 3].map((size) => ({ term: "\u00a0".repeat(size + 6), value: "\u00a0".repeat(30) })),
}

interface TopBarLanguageOption {
    readonly value: string
    readonly label: string
    readonly name: string
}

interface TopBarLanguage {
    readonly label: string
    readonly locale: string
    readonly isPending: boolean
    readonly options: ReadonlyArray<TopBarLanguageOption>
}

interface VerifyTopBarData {
    readonly brand: string
    readonly logoSrc: string
    readonly homeHref: string
    readonly signIn: string
    readonly language: TopBarLanguage
}

interface VerifyExperienceData {
    readonly slot: DataSlot<VerificationScreenView>
    readonly placeholder: VerificationScreenView
    readonly slotLabels: SlotLabels
    readonly note: string
    readonly factsTitle: string
    readonly notFoundTitle: string
    readonly notFoundDescription: string
    readonly topBar: VerifyTopBarData
    readonly homeLabel: string
    readonly homeHref: string
}

interface VerifyExperienceHandlers {
    readonly retry: () => void
    readonly chooseLanguage: (locale: string) => void
    readonly openSignIn: () => void
}

/** Props for {@link VerifyExperienceBase}. */
export type VerifyExperienceBaseProps = {
    readonly shape: "read" | "notFound"
    readonly props: VerifyExperienceData
    readonly on: VerifyExperienceHandlers
}

/** Draws the public verification of one CV line for a recruiter: Verified by StarCi or Revoked, the line, and public facts. */
export const VerifyExperienceBase = (props: VerifyExperienceBaseProps) => {
    const { topBar } = props.props
    return (
        <Page measure="reading">
            <Stack gap="region">
                <Cluster gap="row" align="center" justify="between">
                    <BrandLockup
                        brand={topBar.brand}
                        logoSrc={topBar.logoSrc}
                        homeHref={topBar.homeHref}
                        size="header"
                    />
                    <Cluster gap="inline" align="center">
                        <LanguageMenu
                            label={topBar.language.label}
                            value={topBar.language.locale}
                            options={topBar.language.options}
                            isDisabled={topBar.language.isPending}
                            onChange={props.on.chooseLanguage}
                        />
                        <Button variant="border" onPress={props.on.openSignIn}>
                            {topBar.signIn}
                        </Button>
                    </Cluster>
                </Cluster>
                {props.shape === "notFound" ? (
                    <EmptyNotice
                        scope="page"
                        isError
                        reason="missing"
                        message={props.props.notFoundTitle}
                        description={props.props.notFoundDescription}
                        actionLabel={props.props.homeLabel}
                        actionHref={props.props.homeHref}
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
                                <Heading level={1} scale="standard" isLoading={isLoading}>
                                    {view.line}
                                </Heading>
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
                                            description: fact.value,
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
            </Stack>
        </Page>
    )
}
