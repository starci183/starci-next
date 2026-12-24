import type { SyntheticEvent } from "react"
import { Alert, Button, Cluster, SocialSignIn, Stack, Text, TextAction } from "@starci/grammar/common"
import type { AuthNoticeView } from "@/modules/types"
import { AuthCardHeading, AuthDetailsForm, AuthSentSteps, type AuthDetailsLabels } from "@starci-next/ui"

/** The drawings of the panel: the three detail forms and the note that the emailed link was sent. */
export const AUTH_PANEL_SHAPES = ["signIn", "signUp", "forgot", "sent"] as const

/** One drawing of the sign-in card. */
export type AuthPanelShape = (typeof AUTH_PANEL_SHAPES)[number]

/** Social sign-in provider identifier. */
export type AuthSocialProvider = "google" | "github"

/** One segment of the subtitle (plain or emphasized). */
export interface AuthSubtitleSegment {
    readonly id: string
    readonly text: string
    readonly isStrong: boolean
}

/** One offered social sign-in provider and its button label. */
export interface AuthSocialProviderOption {
    readonly id: AuthSocialProvider
    readonly label: string
}

/** Social sign-in configuration for {@link AuthPanelBase}. */
export interface AuthSocialData {
    readonly providers: ReadonlyArray<AuthSocialProviderOption>
    readonly dividerLabel: string
    readonly pendingId: AuthSocialProvider | undefined
    readonly pendingLabel: string
}

/** Three-step instructions shown after sending an email link. */
export interface AuthSentStepsData {
    readonly sent: string
    readonly open: string
    readonly confirm: string
}

/** Sent-email state data for {@link AuthPanelBase}. */
export interface AuthSentData {
    readonly resend: string
    readonly resendWait: string | undefined
    readonly stepsLabel: string
    readonly steps: AuthSentStepsData
    readonly anotherEmail: string
}

/** Resolved view data for {@link AuthPanelBase}. */
export interface AuthPanelData {
    readonly title: string
    readonly subtitle: ReadonlyArray<AuthSubtitleSegment>
    readonly notice: AuthNoticeView | undefined
    readonly hasSocial: boolean
    readonly social: AuthSocialData
    readonly details: AuthDetailsLabels
    readonly sent: AuthSentData
    readonly isEmbedded: boolean
    readonly isPending: boolean
    readonly isTermsAccepted: boolean
    readonly passwordCount: number
    readonly isRefused: boolean
    readonly emailError: string | undefined
    readonly passwordError: string | undefined
    readonly confirmError: string | undefined
    readonly termsError: string | undefined
    readonly promptQuestion: string
    readonly promptAction: string
}

/** Actions handled by {@link AuthPanelBase}. */
export interface AuthPanelHandlers {
    readonly submitDetails: (input: FormData, event: SyntheticEvent<HTMLFormElement>) => void
    readonly resend: () => void
    readonly anotherEmail: () => void
    readonly forgot: () => void
    readonly terms: (isAccepted: boolean) => void
    readonly password: (count: number) => void
    readonly social: (provider: AuthSocialProvider) => void
    readonly prompt: () => void
}

/** Props for {@link AuthPanelBase}. */
export interface AuthPanelBaseProps {
    readonly shape: AuthPanelShape
    readonly props: AuthPanelData
    readonly on: AuthPanelHandlers
}

/** Renders the subtitle segments, emphasizing highlighted spans. */
const renderSubtitle = (segments: ReadonlyArray<AuthSubtitleSegment>) =>
    segments.map((segment) =>
        segment.isStrong ? (
            <Text key={segment.id} as="span" role="label.item">
                {segment.text}
            </Text>
        ) : (
            segment.text
        ),
    )

/** Renders the mode-switching prompt on detail shapes only. */
const ModePrompt = (props: AuthPanelBaseProps) => {
    switch (props.shape) {
        case "sent":
            return null
        case "signIn":
        case "signUp":
        case "forgot":
            return (
                <Cluster gap="inline" justify="center">
                    <Text role="body" tone="muted">
                        {props.props.promptQuestion}
                    </Text>
                    <TextAction appearance="inline" onPress={props.on.prompt}>
                        {props.props.promptAction}
                    </TextAction>
                </Cluster>
            )
    }
}

/** The form of the shape: the sent note with its resend and other-email actions, or the details form of the mode. */
const Body = (props: AuthPanelBaseProps) => {
    switch (props.shape) {
        case "sent":
            return (
                <Stack gap="row">
                    <AuthSentSteps label={props.props.sent.stepsLabel} steps={props.props.sent.steps} />
                    <Button
                        variant="border"
                        width="fill"
                        isPending={props.props.isPending}
                        isDisabled={props.props.sent.resendWait !== undefined}
                        onPress={props.on.resend}
                    >
                        {props.props.sent.resendWait ?? props.props.sent.resend}
                    </Button>
                    <Cluster gap="inline" justify="center">
                        <TextAction appearance="inline" onPress={props.on.anotherEmail}>
                            {props.props.sent.anotherEmail}
                        </TextAction>
                    </Cluster>
                </Stack>
            )
        case "signIn":
        case "signUp":
        case "forgot":
            return (
                <AuthDetailsForm
                    shape={props.shape}
                    labels={props.props.details}
                    isPending={props.props.isPending}
                    isTermsAccepted={props.props.isTermsAccepted}
                    isRefused={props.props.isRefused}
                    emailError={props.props.emailError}
                    passwordError={props.props.passwordError}
                    confirmError={props.props.confirmError}
                    termsError={props.props.termsError}
                    onSubmit={props.on.submitDetails}
                    passwordCount={props.props.passwordCount}
                    onPasswordChange={props.on.password}
                    onTermsChange={props.on.terms}
                    onForgot={props.on.forgot}
                />
            )
    }
}

/**
 * The head of the panel. In the sign-in modal the dialog's title is the only heading (it follows the step), so the panel adds
 * just the support line, and none on the first sign-in, where the submit says the rest.
 */
const Head = (props: Pick<AuthPanelBaseProps, "shape" | "props">) => {
    if (!props.props.isEmbedded)
        return <AuthCardHeading title={props.props.title} subtitle={renderSubtitle(props.props.subtitle)} level={1} />
    switch (props.shape) {
        case "signIn":
            return null
        case "signUp":
        case "forgot":
        case "sent":
            return <Text tone="muted">{renderSubtitle(props.props.subtitle)}</Text>
    }
}

/**
 * The sign-in panel of ui.identity.sign-in, on the ground with no card round it (the entry frame and the dialog own its measure):
 * the title, the support line, the one notice, the social buttons, the form of its shape and, on a details form, the line that
 * switches mode (the sent note has none, as on the board).
 */
export const AuthPanelBase = (props: AuthPanelBaseProps) => (
    <Stack gap="section">
        <Head shape={props.shape} props={props.props} />
        {props.props.notice === undefined ? null : (
            <Alert
                tone={props.props.notice.tone}
                title={props.props.notice.title}
                description={props.props.notice.description}
            />
        )}
        {props.props.hasSocial ? (
            <SocialSignIn
                {...props.props.social}
                isDisabled={props.props.isPending}
                onChoose={(id) => props.on.social(id === "github" ? "github" : "google")}
            />
        ) : null}
        <Body {...props} />
        <ModePrompt {...props} />
    </Stack>
)
