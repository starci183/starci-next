"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useOrigin } from "@/hooks/profile"
import {
    useMutateCreateMcpTokenSwr,
    useMutateRevokeMcpTokenSwr,
    useQueryMcpTokensSwr,
    type CreatedMcpToken,
} from "@/hooks/swr"
import { ApiFailure } from "@/modules/failure"
import { useRefusalToast } from "@/modules/toast"

/** Why a token step did not go through, as the screen words it; each comes from a stable error code, never a status. */
export type McpConnectIssue = "none" | "limit" | "name" | "other"

/** The stable mcp codes a token step answers, by the issue each one is. */
const ISSUE_OF_CODE: Readonly<Record<string, McpConnectIssue>> = {
    MCP_TOKEN_LIMIT: "limit",
    MCP_TOKEN_NAME_INVALID: "name",
}

const issueOf = (error: unknown): McpConnectIssue =>
    error instanceof ApiFailure && error.code !== undefined ? (ISSUE_OF_CODE[error.code] ?? "other") : "other"

/** What the connect screen holds and does. */
export type McpConnect = {
    /** The endpoint and the tokens, once read. */
    readonly connection: ReturnType<typeof useQueryMcpTokensSwr>["data"]
    readonly connectionError: unknown
    readonly isConnectionLoading: boolean
    readonly retry: () => void
    /** The endpoint as the learner pastes it: an absolute address, built on the page origin while the server knows none. */
    readonly endpoint: string
    readonly name: string
    readonly setName: (value: string) => void
    /** `onDone` runs once the dialog has nothing left to hold: the token was made, or the plan takes no more. */
    readonly create: (onDone: () => void) => void
    readonly isCreating: boolean
    /** The token just created, with its secret, until the learner leaves or creates another. */
    readonly created: CreatedMcpToken | undefined
    readonly dismissCreated: () => void
    /** Rejects when the revoke is refused. */
    readonly revoke: (id: string) => Promise<void>
    readonly revokingId: string | undefined
    readonly issue: McpConnectIssue
}

/** The endpoint address, the learner access tokens, create and revoke, for the signed-in learner. */
export const useMcpConnect = (isSignedIn: boolean): McpConnect => {
    const t = useTranslations("app.connectAi")
    const { refuse, closeLast } = useRefusalToast()
    const [name, setName] = useState("")
    const [issue, setIssue] = useState<McpConnectIssue>("none")
    const [created, setCreated] = useState<CreatedMcpToken | undefined>(undefined)
    const [revokingId, setRevokingId] = useState<string | undefined>(undefined)
    const origin = useOrigin()
    const connection = useQueryMcpTokensSwr(isSignedIn)
    const creator = useMutateCreateMcpTokenSwr()
    const revoker = useMutateRevokeMcpTokenSwr()
    const declared = connection.data?.mcpConnectInfo.endpoint ?? "/mcp"
    const create = (onDone: () => void): void => {
        setIssue("none")
        closeLast()
        creator
            .trigger(name)
            .then((token) => {
                setCreated(token)
                setName("")
                onDone()
                return connection.mutate()
            })
            .catch((error: unknown) => {
                const refused = issueOf(error)
                // a name is said on its field, anything else is a toast, a full plan too
                if (refused === "name") setIssue(refused)
                else refuse({ title: t(`error.${refused}`) })
                if (refused === "limit") onDone()
            })
    }
    const revoke = async (id: string): Promise<void> => {
        closeLast()
        setRevokingId(id)
        try {
            await revoker.trigger(id)
            await connection.mutate()
        } catch (error: unknown) {
            refuse({ title: t(`error.${issueOf(error)}`) })
            throw error
        } finally {
            setRevokingId(undefined)
        }
    }
    return {
        connection: connection.data,
        connectionError: connection.error,
        isConnectionLoading: connection.isLoading,
        retry: () => void connection.mutate(),
        endpoint: declared.startsWith("/") ? `${origin}${declared}` : declared,
        name,
        setName: (value) => {
            setName(value)
            setIssue("none")
        },
        create,
        isCreating: creator.isMutating,
        created,
        dismissCreated: () => setCreated(undefined),
        revoke,
        revokingId,
        issue,
    }
}
