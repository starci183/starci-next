"use client"

import { useQueryPracticeSubmissionsSwr } from "@/hooks/swr"
import { listOf } from "./practice.shared"
import type { PracticeSolveState } from "./usePracticeSolveScreen"

type SubmissionsRead = ReturnType<typeof useQueryPracticeSubmissionsSwr>

/** The learner's past submissions of one pattern, page by page, with where their read stands. */
export type SubmissionHistory = {
    readonly history: NonNullable<SubmissionsRead["data"]>[number]["items"]
    readonly hasMore: boolean
    readonly isLoadingMore: boolean
    readonly status: PracticeSolveState["submissionsStatus"]
    readonly more: () => void
    readonly refresh: () => void
}

/** Reads the submissions of a pattern and keeps the way to the next page. */
export const useSubmissionHistory = (patternId: string | undefined, locale: string): SubmissionHistory => {
    const read = useQueryPracticeSubmissionsSwr(patternId, locale)
    const pages = listOf(read.data)
    const unread = read.error === undefined ? "loading" : "failed"
    return {
        history: pages.flatMap((page) => page.items),
        hasMore: pages.length > 0 && pages.at(-1)?.nextCursor !== null,
        isLoadingMore: read.isValidating,
        status: read.data === undefined ? unread : "ready",
        more: () => void read.setSize(read.size + 1),
        refresh: () => void read.mutate(),
    }
}
