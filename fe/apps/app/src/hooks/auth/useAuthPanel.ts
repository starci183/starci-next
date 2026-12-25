"use client"

import { useLocale, useTranslations } from "next-intl"
import { useEffect, useRef, useState } from "react"
import { usePostAuthDoorSwr, usePostAuthSignInSwr } from "@/hooks/swr"
import { clearSignInMark } from "@/modules/auth-session"
import { apiUrl } from "@/modules/config"
import { useGoodNewsToast, useRefusalToast } from "@/modules/toast"
import {
    emailOf,
    failurePatch,
    goodNewsOf,
    refusalOf,
    fieldOf,
    startState,
    wrongFieldsOf,
    type AuthMode,
    type AuthNotice,
    type AuthState,
    type FormSubmit,
    type SocialProvider,
} from "./auth.shared"

/** What the panel starts from: its mode, the notice the route brought and where a finished sign-in goes. */
type AuthPanelInput = {
    readonly mode: AuthMode
    readonly notice: AuthNotice | undefined
    /** The validated path to return to, already locale-aware, or the home path. */
    readonly destination: string
    /** The validated `returnTo` the route carried, sent to the Google and GitHub doors, or undefined. */
    readonly returnTo: string | undefined
    /** What a finished sign-in does: the page refreshes the session and the guard leaves once; the modal refreshes and closes. */
    readonly onSignedIn: () => void
}

/** What useAuthPanel answers: the state to draw, whether a call runs and the actions of the screen. */
type AuthPanelHook = {
    readonly state: AuthState
    readonly pending: boolean
    readonly submitDetails: FormSubmit
    readonly resend: () => void
    readonly chooseAnotherEmail: () => void
    readonly switchMode: (mode: AuthMode) => void
    readonly startGoogle: () => void
    readonly startGitHub: () => void
}

/** Tells once what the route brought: good news or a failed social sign-in. */
const useArrivalToast = (notice: AuthNotice | undefined): void => {
    const t = useTranslations("app.auth")
    const { refuse } = useRefusalToast()
    const toastGoodNews = useGoodNewsToast()
    // The page arrives by a full load, so this is told once.
    const hasToldArrival = useRef(false)
    useEffect(() => {
        if (hasToldArrival.current) return
        const news = goodNewsOf(notice, t)
        const refusal = notice === "socialFailed" ? refusalOf({ notice }, t) : undefined
        if (news === undefined && refusal === undefined) return
        hasToldArrival.current = true
        if (news !== undefined) toastGoodNews(news)
        if (refusal !== undefined) refuse(refusal)
    }, [notice, t, toastGoodNews, refuse])
}

/**
 * The state machine of the sign-in screen over the auth doors of the back end: password sign-in keeps the session in place,
 * sign-up and password reset send an emailed link (the `sent` step), the link opens the confirm or reset page, and Google or
 * GitHub sign-in leaves for the provider. Every refusal is read from the stable wire code of the answer, never the status.
 */
export const useAuthPanel = (input: AuthPanelInput): AuthPanelHook => {
    const language = useLocale() === "vi" ? "vi" : "en"
    const [state, setState] = useState<AuthState>(() => startState(input.mode, input.notice))
    const door = usePostAuthDoorSwr()
    const login = usePostAuthSignInSwr()
    const t = useTranslations("app.auth")
    const { refuse: toastRefusal, closeLast } = useRefusalToast()
    const toastGoodNews = useGoodNewsToast()
    useArrivalToast(input.notice)
    const patch = (change: Partial<AuthState>): void => setState((current) => ({ ...current, ...change }))
    const refuse = (change: Partial<AuthState>): void => {
        patch(change)
        const refusal = refusalOf(change, t)
        if (refusal !== undefined) toastRefusal(refusal)
    }
    const signIn = async (email: string, password: string): Promise<void> => {
        closeLast()
        const failure = await login.trigger({ email, password })
        if (failure === undefined) {
            clearSignInMark()
            input.onSignedIn()
            return
        }
        const change = failurePatch(failure.code)
        refuse(change.notice === "notConfirmed" ? { ...change, step: "sent", sentTo: email } : change)
    }
    const send = async (name: "signup" | "forgot", body: Record<string, string>, email: string): Promise<void> => {
        closeLast()
        const failure = await door.trigger({ door: name, body })
        if (failure !== undefined) return refuse(failurePatch(failure.code))
        patch({ step: "sent", sentTo: email, problem: undefined, notice: undefined })
    }
    const submitDetails: FormSubmit = (form) => {
        const email = emailOf(form)
        const password = fieldOf(form, "password")
        const wrong = wrongFieldsOf(state.mode, form)
        patch({ problem: wrong === undefined ? undefined : { kind: "fields", ...wrong }, notice: undefined })
        if (wrong !== undefined) return
        if (state.mode === "signUp") void send("signup", { email, password, language }, email)
        else if (state.mode === "forgot") void send("forgot", { email, language }, email)
        else void signIn(email, password)
    }
    const resend = (): void => {
        const email = state.sentTo
        if (email === undefined) return
        closeLast()
        void door
            .trigger({ door: state.mode === "forgot" ? "forgot" : "resend", body: { email, language } })
            .then((failure) => {
                if (failure !== undefined) return refuse(failurePatch(failure.code))
                patch({ notice: undefined, problem: undefined })
                toastGoodNews({ title: t("notice.linkResent") })
            })
    }
    // The browser leaves for the provider's door with the same `returnTo`; the door's callback lands back on the web origin.
    const startProvider = (provider: SocialProvider): void => {
        patch({ socialPending: provider, problem: undefined, notice: undefined })
        const next = input.returnTo === undefined ? "" : `?returnTo=${encodeURIComponent(input.returnTo)}`
        window.location.assign(`${apiUrl()}/auth/${provider}${next}`)
    }
    const startGoogle = (): void => startProvider("google")
    const startGitHub = (): void => startProvider("github")
    return {
        state,
        pending: door.pending || login.pending,
        submitDetails,
        resend,
        chooseAnotherEmail: () => patch({ step: "details", sentTo: undefined, problem: undefined, notice: undefined }),
        switchMode: (mode) => setState(startState(mode, undefined)),
        startGoogle,
        startGitHub,
    }
}
