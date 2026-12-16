"use client"

import { useCallback, useEffect, useState } from "react"
import {
    useMutateRunCourseLabTestsSwr,
    useMutateSetCourseLabChaosSwr,
    useMutateStartCourseLabSwr,
    useMutateSubmitCourseLabSwr,
} from "@/hooks/swr"

const REQUEST_WAIT_MS = 90_000

type Requested = {
    readonly syncedAt: string
    readonly kind: "start" | "other"
}

/** Inputs required to dispatch relay commands for the active course lab. */
export type CourseLabCommandsInput = {
    readonly courseId: string
    readonly lessonId: string
    readonly hasLab: boolean
    readonly syncedAt: string
    readonly mutate: () => Promise<unknown>
}

/** In-flight state and command handlers for starting, testing, and submitting a lab. */
export type CourseLabCommands = {
    readonly isBusy: boolean
    readonly isStartRequested: boolean
    readonly isSubmitting: boolean
    readonly failure: unknown
    readonly start: (kind: Requested["kind"], folder: string | undefined) => void
    readonly runTests: () => void
    readonly setChaos: (chaosIds: ReadonlyArray<string>) => void
    readonly submit: (hintsOpened: number, timeSpentMs: number) => void
}

/** Sends lab commands to the learner's machine through the relay and tracks the in-flight state. */
export const useCourseLabCommands = (input: CourseLabCommandsInput): CourseLabCommands => {
    const { courseId, lessonId, hasLab, syncedAt, mutate } = input
    const [requested, setRequested] = useState<Requested | undefined>(undefined)
    const [failure, setFailure] = useState<unknown>(undefined)
    const starter = useMutateStartCourseLabSwr()
    const tester = useMutateRunCourseLabTestsSwr()
    const switcher = useMutateSetCourseLabChaosSwr()
    const submitter = useMutateSubmitCourseLabSwr()

    const active = requested !== undefined && (!hasLab || syncedAt === requested.syncedAt) ? requested : undefined

    useEffect(() => {
        if (active === undefined) return undefined
        const timer = setTimeout(() => setRequested(undefined), REQUEST_WAIT_MS)
        return () => clearTimeout(timer)
    }, [active])

    const send = useCallback(
        (kind: Requested["kind"], run: () => Promise<unknown>): void => {
            setFailure(undefined)
            setRequested({ kind, syncedAt })
            run()
                .then(() => mutate())
                .catch((error: unknown) => {
                    setFailure(error)
                    setRequested(undefined)
                })
        },
        [mutate, syncedAt],
    )

    const { trigger: triggerStart } = starter
    const start = useCallback(
        (kind: Requested["kind"], folder: string | undefined): void =>
            send(kind, () => triggerStart({ courseId, lessonId, dir: folder ?? null })),
        [send, triggerStart, courseId, lessonId],
    )

    return {
        isBusy: active !== undefined,
        isStartRequested: active?.kind === "start",
        isSubmitting: submitter.isMutating,
        failure,
        start,
        runTests: () => send("other", () => tester.trigger({ courseId, lessonId })),
        setChaos: (chaosIds) => send("other", () => switcher.trigger({ courseId, lessonId, chaosIds: [...chaosIds] })),
        submit: (hintsOpened, timeSpentMs) =>
            send("other", () =>
                submitter.trigger({ courseId, lessonId, hintsOpened, timeSpentMs: Math.round(timeSpentMs) }),
            ),
    }
}
