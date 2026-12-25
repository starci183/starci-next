"use client"

import { useFormatter, useTranslations } from "next-intl"
import { useState } from "react"
import { useSession } from "@/hooks/auth"
import { useMcpConnect, useRevokeQuestion, type McpConnectIssue } from "@/hooks/mcpConnect"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useDocumentTitle } from "@/hooks/title"
import type { ConnectAiLabels, ConnectAiToken, DevicesPairStep } from "@/modules/types"
import { CONNECT_AI_PLACEHOLDER, ConnectAiBase } from "./component"

/** The moment relative times are counted from (next-intl asks for it explicitly). */
const NOW = (): Date => new Date()

type Translate = ReturnType<typeof useTranslations>

const labelsOf = (t: Translate): ConnectAiLabels => ({
    pageHeading: t("pageHeading"),
    pageSub: t("pageSub"),
    endpointTitle: t("endpointTitle"),
    endpointHint: t("endpointHint"),
    tokensTitle: t("tokensTitle"),
    tokensEmpty: t("tokensEmpty"),
    tokensEmptyText: t("tokensEmptyText"),
    tokensLimit: t("tokensLimit"),
    nameLabel: t("nameLabel"),
    namePlaceholder: t("namePlaceholder"),
    create: t("create"),
    creating: t("creating"),
    revoke: t("revoke"),
    revoking: t("revoking"),
    rowMenu: (name) => t("rowMenu", { name }),
    revokeText: t("revokeText"),
    revokeConfirm: t("revokeConfirm"),
    revokeKeep: t("revokeKeep"),
    createdTitle: t("createdTitle"),
    createdHint: t("createdHint"),
    dismiss: t("dismiss"),
    canTitle: t("canTitle"),
    canText: t("canText"),
    cannotTitle: t("cannotTitle"),
    cannotText: t("cannotText"),
    oauthTitle: t("oauthTitle"),
    oauthNote: t("oauthNote"),
    guidesTitle: t("guidesTitle"),
    copy: t("copy"),
    copied: t("copied"),
    copyFailed: t("copyFailed"),
    createTitle: t("createTitle"),
    cancel: t("cancel"),
    closeLabel: t("closeLabel"),
    claudeSummary: t("claudeSummary"),
    codexSummary: t("codexSummary"),
    chatgptSummary: t("chatgptSummary"),
    boundarySummary: t("boundarySummary"),
})

/** The words of the lasting refusal that stands on the page: the plan holds no more tokens. */
const noticeOf = (t: Translate, issue: McpConnectIssue): string => (issue === "limit" ? t("error.limit") : "")

/** What is wrong with the typed name, said on its field: there is none yet, or the server did not take it. */
const nameProblemOf = (t: Translate, isMissing: boolean, issue: McpConnectIssue): string | undefined => {
    if (isMissing) return t("createNeedsName")
    return issue === "name" ? t("error.name") : undefined
}

/** The connect screen of the learner: the MCP address, the access tokens and how to add the connector to Claude and ChatGPT. */
export const ConnectAi = () => {
    const t = useTranslations("app.connectAi")
    const format = useFormatter()
    const session = useSession()
    const connect = useMcpConnect(session.status === "signed-in")
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [isNameMissing, setIsNameMissing] = useState(false)
    const question = useRevokeQuestion(connect.revoke)
    useDocumentTitle(t("pageTitle"))
    const read = { data: connect.connection, error: connect.connectionError, isLoading: connect.isConnectionLoading }
    const tokensOf = (): ReadonlyArray<ConnectAiToken> =>
        (connect.connection?.mcpTokens ?? []).map((token) => ({
            id: token.id,
            name: token.name,
            detail:
                token.lastUsedAt === null
                    ? t("neverUsed", { hint: token.hint })
                    : t("lastUsed", { hint: token.hint, when: format.relativeTime(new Date(token.lastUsedAt), NOW()) }),
            isRevoking: connect.revokingId === token.id,
        }))
    const stepsOf = (
        guide: "claude" | "codex" | "chatgpt",
        keys: ReadonlyArray<string>,
    ): ReadonlyArray<DevicesPairStep> =>
        keys.map((key) => ({
            title: t(`${guide}.${key}.title`),
            command: t.has(`${guide}.${key}.command`)
                ? t(`${guide}.${key}.command`, { endpoint: connect.endpoint })
                : undefined,
            note: t(`${guide}.${key}.note`),
        }))
    return (
        <ConnectAiBase
            props={{
                labels: labelsOf(t),
                slotLabels: { ...useSlotLabels()(t("tokensEmpty")), error: t("tokensError") },
                endpoint: connect.endpoint,
                guides: [
                    { id: "claude", title: t("claude.title"), steps: stepsOf("claude", ["open", "add", "code"]) },
                    { id: "codex", title: t("codex.title"), steps: stepsOf("codex", ["token", "add"]) },
                    { id: "chatgpt", title: t("chatgpt.title"), steps: stepsOf("chatgpt", ["enable", "add", "use"]) },
                ],
                tokens: settledListSlot(mapSlot(slotOfSwr(read), tokensOf)),
                placeholder: CONNECT_AI_PLACEHOLDER,
                name: connect.name,
                nameProblem: nameProblemOf(t, isNameMissing, connect.issue),
                isCreating: connect.isCreating,
                createdSecret: connect.created?.secret,
                notice: noticeOf(t, connect.issue),
                isCreateOpen,
                revokeTitle: t("revokeTitle", { name: question.name }),
                isRevokeOpen: question.isOpen,
            }}
            on={{
                changeName: (value) => {
                    connect.setName(value)
                    setIsNameMissing(false)
                },
                create: () => {
                    if (connect.name.trim() === "") {
                        setIsNameMissing(true)
                        return
                    }
                    connect.create(() => setIsCreateOpen(false))
                },
                openCreate: (isOpen) => {
                    setIsNameMissing(false)
                    setIsCreateOpen(isOpen)
                },
                askRevoke: (id) => question.ask(tokensOf().find((token) => token.id === id)),
                confirmRevoke: question.confirm,
                closeRevoke: question.close,
                dismissCreated: connect.dismissCreated,
                retry: connect.retry,
            }}
        />
    )
}
