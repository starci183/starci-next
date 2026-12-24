"use client"

import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import {
    clockOf,
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    RESEND_WAIT_SECONDS,
    useAuthPanel,
    useSignedInGuard,
    type AuthMode,
    type AuthState,
    type ResendCountdown,
    type SocialProvider,
} from "@/hooks/auth"
import { fieldErrorsOf, noticeOf, type Translator } from "@/hooks/authNotices"
import { githubSignInEnabled, googleSignInEnabled } from "@/modules/config"
import { useSignInModalStore } from "@/hooks/zustand/signInModal"
import { AuthPanelBase, type AuthPanelBaseProps, type AuthPanelShape, type AuthSubtitleSegment } from "./component"

/** Props for {@link AuthPanel}. */
export type AuthPanelProps = {
    readonly mode: AuthMode
    readonly notice: AuthState["notice"]
    readonly destination: string
    readonly returnTo: string | undefined
    readonly presentation: "page" | "modal"
}

interface AuthModeCopy {
    readonly title: string
    readonly subtitle: ReadonlyArray<AuthSubtitleSegment>
    readonly submit: string
    readonly promptQuestion: string
    readonly promptAction: string
}

const shapeOf = (state: AuthState): AuthPanelShape => (state.step === "sent" ? "sent" : state.mode)
const textOf = (node: unknown): string => {
    if (typeof node === "string") return node
    return Array.isArray(node) ? node.map((part) => textOf(part)).join("") : ""
}
const modeCopyOf = (mode: AuthMode, t: Translator): AuthModeCopy => ({
    title: t(`${mode}.title`),
    subtitle: [{ id: "plain", text: t(`${mode}.subtitle`), isStrong: false }],
    submit: t(`${mode}.submit`),
    promptQuestion: t(`${mode}.promptQuestion`),
    promptAction: t(`${mode}.promptAction`),
})

const sentSubtitleOf = (
    key: "sent.subtitleReset" | "sent.subtitleConfirm",
    email: string,
    t: Translator,
): ReadonlyArray<AuthSubtitleSegment> => {
    const marker = "\u0000"
    const rendered = t.rich(key, { email, b: (chunks) => `${marker}${textOf(chunks)}${marker}` })
    return textOf(rendered)
        .split(marker)
        .map((text, index) => ({ id: `seg-${index}`, text, isStrong: index % 2 === 1 }))
        .filter((segment) => segment.text.length > 0)
}

const headingOf = (state: AuthState, t: Translator) => {
    const copy = modeCopyOf(state.mode, t)
    if (state.step === "details") return copy
    const prompt = state.mode === "forgot" ? modeCopyOf("forgot", t) : modeCopyOf("signUp", t)
    return {
        title: t("sent.title"),
        subtitle: sentSubtitleOf(
            state.mode === "forgot" ? "sent.subtitleReset" : "sent.subtitleConfirm",
            state.sentTo ?? "",
            t,
        ),
        promptQuestion: prompt.promptQuestion,
        promptAction: prompt.promptAction,
    }
}

const detailsLabelsOf = (state: AuthState, t: Translator): AuthPanelBaseProps["props"]["details"] => {
    const copy = modeCopyOf(state.mode, t)
    return {
        form: copy.title,
        email: t("field.email"),
        password: t("field.password"),
        newPassword: t("field.newPassword"),
        confirm: t("field.confirm"),
        passwordLength: {
            label: t("field.passwordLength", { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH }),
            min: PASSWORD_MIN_LENGTH,
            max: PASSWORD_MAX_LENGTH,
            reading: (count) => t("field.passwordReading", { count, max: PASSWORD_MAX_LENGTH }),
        },
        emailPlaceholder: t("field.emailPlaceholder"),
        passwordPlaceholder: t("field.passwordPlaceholder"),
        confirmPlaceholder: t("field.confirmPlaceholder"),
        reveal: t("field.reveal"),
        hide: t("field.hide"),
        terms: t("field.terms"),
        forgotLink: t("forgotLink"),
        termsRequired: t("field.termsRequired"),
        submit: copy.submit,
    }
}

const socialProvidersOf = (): ReadonlyArray<SocialProvider> => [
    ...(googleSignInEnabled() ? (["google"] as const) : []),
    ...(githubSignInEnabled() ? (["github"] as const) : []),
]

const socialLabelsOf = (state: AuthState, t: Translator): AuthPanelBaseProps["props"]["social"] => ({
    providers: socialProvidersOf().map((id) => ({ id, label: t(`social.${id}`) })),
    dividerLabel: t("social.or"),
    pendingId: state.socialPending,
    pendingLabel: t("social.redirecting", {
        provider: t(state.socialPending === "github" ? "social.githubName" : "social.googleName"),
    }),
})

/** The sign-in panel of the sign-in screen and modal: its state machine over the auth doors, drawn by its pure twin. */
export const AuthPanel = (props: AuthPanelProps) => {
    const t = useTranslations("app.auth")
    const setSignInOpen = useSignInModalStore((state) => state.setOpen)
    const panel = useAuthPanel({
        mode: props.mode,
        notice: props.notice,
        destination: props.destination,
        returnTo: props.returnTo,
        // The session change remounts the viewer cache (every read starts afresh): the modal closes in place, the page leaves with a full navigation.
        onSignedIn: () => {
            if (props.presentation === "modal") setSignInOpen(false)
            else window.location.assign(props.destination)
        },
    })
    const [isTermsAccepted, setIsTermsAccepted] = useState(false)
    const [passwordCount, setPasswordCount] = useState(0)
    const [resends, setResends] = useState(0)
    const sentKey = panel.state.step === "sent" ? `${panel.state.sentTo ?? ""}#${resends}` : undefined
    const [countdown, setCountdown] = useState<ResendCountdown>({ key: sentKey, left: RESEND_WAIT_SECONDS })
    useEffect(() => {
        if (sentKey === undefined) return
        const timer = window.setInterval(() => {
            setCountdown((current) => {
                const base = current.key === sentKey ? current.left : RESEND_WAIT_SECONDS
                return { key: sentKey, left: Math.max(0, base - 1) }
            })
        }, 1000)
        return () => window.clearInterval(timer)
    }, [sentKey])
    const waitLeft = countdown.key === sentKey ? countdown.left : RESEND_WAIT_SECONDS
    const switchMode = (mode: AuthMode): void => {
        setPasswordCount(0)
        panel.switchMode(mode)
    }
    const isSignedOut = useSignedInGuard(props.destination, props.presentation === "page")
    const { state } = panel
    if (!isSignedOut) return null
    return (
        <AuthPanelBase
            shape={shapeOf(state)}
            props={{
                ...headingOf(state, t),
                isEmbedded: props.presentation === "modal",
                ...fieldErrorsOf(state, t),
                notice: noticeOf(state, t),
                hasSocial: socialProvidersOf().length > 0 && state.step === "details" && state.mode !== "forgot",
                social: socialLabelsOf(state, t),
                details: detailsLabelsOf(state, t),
                sent: {
                    resend: t("sent.resend"),
                    resendWait: waitLeft > 0 ? t("sent.resendIn", { time: clockOf(waitLeft) }) : undefined,
                    stepsLabel: t("sent.steps.label"),
                    steps: { sent: t("sent.steps.sent"), open: t("sent.steps.open"),
                        confirm: t(state.mode === "forgot" ? "sent.steps.newPassword" : "sent.steps.confirm") },
                    anotherEmail: t("sent.anotherEmail"),
                },
                isPending: panel.pending,
                isTermsAccepted,
                passwordCount,
                isRefused: state.problem?.kind === "credentials",
            }}
            on={{
                submitDetails: panel.submitDetails,
                resend: () => {
                    setResends((count) => count + 1)
                    panel.resend()
                },
                anotherEmail: panel.chooseAnotherEmail,
                forgot: () => switchMode("forgot"),
                terms: setIsTermsAccepted,
                password: setPasswordCount,
                social: (provider) => (provider === "github" ? panel.startGitHub() : panel.startGoogle()),
                prompt: () => switchMode(state.mode === "signIn" && state.step === "details" ? "signUp" : "signIn"),
            }}
        />
    )
}
