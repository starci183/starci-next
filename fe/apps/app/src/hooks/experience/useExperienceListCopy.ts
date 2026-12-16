"use client"

import { useTranslations } from "next-intl"

type ListCopyWaysItem = { readonly id: string; readonly title: string; readonly text: string }

/** The words of the experience list, resolved once by the hook. */
export type ExperienceListCopy = {
    readonly send: string
    readonly tabAll: string
    readonly sourceAll: string
    readonly noteVerified: (date: string, code: string) => string
    readonly noteSent: (date: string, due: string) => string
    readonly noteGraded: (date: string) => string
    readonly noteReturned: (date: string) => string
    readonly noteRevoked: (date: string) => string
    readonly noteNone: string
    readonly pendingNote: string
    readonly practisingNote: string
    readonly gradeChip: (result: string, passed: number, total: number) => string
    readonly defenseChip: (count: number) => string
    readonly signerChip: (role: string) => string
    readonly verifiedCount: (count: number) => string
    readonly pendingCount: (count: number) => string
    readonly hiringGate: (count: number) => string
    readonly ways: ReadonlyArray<ListCopyWaysItem>
    readonly claimText: (accepted: number) => string
}

/** Resolves the translated copy used to render experience list cards and claims. */
export const useExperienceListCopy = (): ExperienceListCopy => {
    const t = useTranslations("app.experience")
    return {
        send: t("send"),
        tabAll: t("tabAll"),
        sourceAll: t("sourceAll"),
        noteVerified: (date, code) => t("noteVerified", { date, code }),
        noteSent: (date, due) => t("noteSent", { date, due }),
        noteGraded: (date) => t("noteGraded", { date }),
        noteReturned: (date) => t("noteReturned", { date }),
        noteRevoked: (date) => t("noteRevoked", { date }),
        noteNone: t("noteNone"),
        pendingNote: t("pendingNote"),
        practisingNote: t("practisingNote"),
        gradeChip: (result, passed, total) =>
            t("gradeChip", { result: result === "pass" ? t("gradePass") : t("gradeFail"), passed, total }),
        defenseChip: (count) => t("defenseChip", { count }),
        signerChip: (role) => t("signerChip", { role }),
        verifiedCount: (count) => t("verifiedCount", { count }),
        pendingCount: (count) => t("pendingCount", { count }),
        hiringGate: (count) => t("hiringGate", { count }),
        ways: [
            { id: "essentials", title: t("ways.essentials.title"), text: t("ways.essentials.text") },
            { id: "projects", title: t("ways.projects.title"), text: t("ways.projects.text") },
            { id: "harness", title: t("ways.harness.title"), text: t("ways.harness.text") },
            { id: "practice", title: t("ways.practice.title"), text: t("ways.practice.text") },
        ],
        claimText: (accepted) => t("claimText", { accepted }),
    }
}
