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
    /** Called as a command is sent, before its answer. */
    readonly onSend: () => void
    /** Says a command the relay refused; `again` sends a plain relay command for the way out that reconnects. */
    readonly onRefused: (failure: unknown, again: () => void) => void
}

/** In-flight state and command handlers for starting, testing, and submitting a lab. */
export type CourseLabCommands = {
    readonly isBusy: boolean
    readonly isStartRequested: boolean
    readonly isSubmitting: boolean
    readonly start: (kind: Requested["kind"], folder: string | undefined) => void
    readonly runTests: () => void
    readonly setChaos: (chaosIds: ReadonlyArray<string>) => void
    readonly submit: (hintsOpened: number, timeSpentMs: number) => void
}

/** What a sent command reads and reports to. */
type Dispatch = {
    readonly syncedAt: string
    readonly setRequested: (requested: Requested | undefined) => void
    readonly mutate: () => Promise<unknown>
    readonly onSend: CourseLabCommandsInput["onSend"]
    readonly onRefused: CourseLabCommandsInput["onRefused"]
    /** The plain command the way out of a refusal sends. */
    readonly again: () => Promise<unknown>
}

/** Sends one command and marks it in flight; a refused one is said with the way to send the plain command again. */
const dispatch = (kind: Requested["kind"], run: () => Promise<unknown>, ways: Dispatch): void => {
    ways.onSend()
    ways.setRequested({ kind, syncedAt: ways.syncedAt })
    run()
        .then(() => ways.mutate())
        .catch((error: unknown) => {
            ways.setRequested(undefined)
            ways.onRefused(error, () => dispatch("other", ways.again, ways))
        })
}

/** Sends lab commands to the learner's machine through the relay and tracks the in-flight state. */
export const useCourseLabCommands = (input: CourseLabCommandsInput): CourseLabCommands => {
    const { courseId, lessonId, hasLab, syncedAt, mutate, onSend, onRefused } = input
    const [requested, setRequested] = useState<Requested | undefined>(undefined)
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

    const { trigger: triggerStart } = starter

    const send = useCallback(
        (kind: Requested["kind"], run: () => Promise<unknown>): void => {
            const again = () => triggerStart({ courseId, lessonId, dir: null })
            dispatch(kind, run, { syncedAt, setRequested, mutate, onSend, onRefused, again })
        },
        [mutate, syncedAt, onSend, onRefused, triggerStart, courseId, lessonId],
    )

    const start = useCallback(
        (kind: Requested["kind"], folder: string | undefined): void =>
            send(kind, () => triggerStart({ courseId, lessonId, dir: folder ?? null })),
        [send, triggerStart, courseId, lessonId],
    )

    return {
        isBusy: active !== undefined,
        isStartRequested: active?.kind === "start",
        isSubmitting: submitter.isMutating,
        start,
        runTests: () => send("other", () => tester.trigger({ courseId, lessonId })),
        setChaos: (chaosIds) => send("other", () => switcher.trigger({ courseId, lessonId, chaosIds: [...chaosIds] })),
        submit: (hintsOpened, timeSpentMs) =>
            send("other", () =>
                submitter.trigger({ courseId, lessonId, hintsOpened, timeSpentMs: Math.round(timeSpentMs) }),
            ),
    }
}
