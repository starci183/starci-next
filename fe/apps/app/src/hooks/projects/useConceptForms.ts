"use client"

import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { issueWordsOf } from "@/hooks/projectMilestone"
import { useMutateExplainProjectConceptSwr, useMutateSetProjectConceptSwr } from "@/hooks/swr"
import { useRefusalToast } from "@/modules/toast"
import { projectIssueOf, type ProjectIssue } from "./projects.shared"

/** What the learner typed for one concept. */
export type ConceptDraft = {
    readonly location: string
    readonly endpoint: string
    readonly sampleBody: string
    readonly excerpt: string
    readonly explanation: string
}

const EMPTY_DRAFT: ConceptDraft = { location: "", endpoint: "", sampleBody: "", excerpt: "", explanation: "" }

/** A refused field of a concept's editor: which one, and why in words. */
export type ConceptProblem = { readonly field: keyof ConceptDraft; readonly words: string }

/** The refusals that name a field of the editor where the code lives. */
const POINTER_FIELDS: Readonly<Partial<Record<ProjectIssue, keyof ConceptDraft>>> = {
    invalidLocation: "location",
    invalidEndpoint: "endpoint",
}

/** The refusals that name a field of the editor that sends the code to the teacher. */
const EXPLAIN_FIELDS: Readonly<Partial<Record<ProjectIssue, keyof ConceptDraft>>> = {
    excerptCredential: "excerpt",
    invalidExplanation: "explanation",
}

/** A refused field, with the concept it stands on. */
type RefusedConceptField = ConceptProblem & { readonly conceptId: string }

/** What a refused command of a concept is told to. */
type ConceptRefusalSinks = {
    readonly field: (refused: RefusedConceptField) => void
    readonly lasting: (issue: ProjectIssue) => void
}

/** Sorts a refused command of a concept: onto its field, as the lasting refusal of the day, or into a toast. */
const useConceptRefusal = (sinks: ConceptRefusalSinks) => {
    const t = useTranslations("app.projects")
    const refuse = useRefusalToast()
    return (conceptId: string, fields: typeof POINTER_FIELDS, error: unknown): void => {
        const next = projectIssueOf(error)
        const field = fields[next]
        if (field !== undefined) sinks.field({ conceptId, field, words: issueWordsOf(t, next) })
        else if (next === "limit") sinks.lasting(next)
        else refuse({ title: issueWordsOf(t, next) })
    }
}

/** Runs one command of a concept at a time and keeps what its refusal left on screen. */
const useConceptRun = (onChanged: () => void) => {
    const [refused, setRefused] = useState<RefusedConceptField | undefined>(undefined)
    const [issue, setIssue] = useState<ProjectIssue>("none")
    const [pendingId, setPendingId] = useState<string | undefined>(undefined)
    const sortRefusal = useConceptRefusal({ field: setRefused, lasting: setIssue })
    const run = (
        conceptId: string,
        fields: typeof POINTER_FIELDS,
        command: () => Promise<unknown>,
        onDone?: () => void,
    ): void => {
        setIssue("none")
        setRefused(undefined)
        setPendingId(conceptId)
        command()
            .then(() => {
                onChanged()
                onDone?.()
            })
            .catch((error: unknown) => sortRefusal(conceptId, fields, error))
            .finally(() => setPendingId(undefined))
    }
    return {
        run,
        issue,
        pendingId,
        problemOf: (conceptId: string): ConceptProblem | undefined =>
            refused?.conceptId === conceptId ? refused : undefined,
        clearProblem: (key: keyof ConceptDraft): void =>
            setRefused((current) => (current?.field === key ? undefined : current)),
    }
}

/** What the concept forms of a milestone hold and do. */
export type ConceptForms = {
    /** The draft of a concept; empty before the learner types. */
    readonly draftOf: (conceptId: string) => ConceptDraft
    readonly write: (conceptId: string, key: keyof ConceptDraft, value: string) => void
    /** `onDone` runs once the command went through, so an editor can close. */
    readonly savePointer: (conceptId: string, onDone?: () => void) => void
    readonly explain: (conceptId: string, onDone?: () => void) => void
    /** The concept whose command is running, or undefined. */
    readonly pendingId: string | undefined
    /** The lasting refusal of the last send, which stays on screen: the day's reads are used up. */
    readonly issue: ProjectIssue
    /** The field of a concept's editor the server refused in the last send, or undefined. */
    readonly problemOf: (conceptId: string) => ConceptProblem | undefined
}

/** What the server already holds of the pointer of a concept, as the forms open with it. */
export type StoredPointer = Pick<ConceptDraft, "location" | "endpoint" | "sampleBody">

const orNull = (text: string): string | null => (text.trim() === "" ? null : text)

/**
 * The forms of the concepts of one milestone: the pointer to code, opened with what is stored, and the explanation for the AI
 * teacher. A refusal about one field stands on that field, the day's limit stays on screen, any other answers with a toast.
 */
export const useConceptForms = (
    projectId: string,
    storedOf: (conceptId: string) => StoredPointer | undefined,
    onChanged: () => void,
): ConceptForms => {
    const locale = useLocale()
    const setConcept = useMutateSetProjectConceptSwr()
    const explainConcept = useMutateExplainProjectConceptSwr()
    const [drafts, setDrafts] = useState<Readonly<Record<string, Partial<ConceptDraft>>>>({})
    const { run, issue, pendingId, problemOf, clearProblem } = useConceptRun(onChanged)
    const draftOf = (conceptId: string): ConceptDraft => ({
        ...EMPTY_DRAFT,
        ...storedOf(conceptId),
        ...drafts[conceptId],
    })
    /** Forgets the typed pointer once it is stored, so the form opens again with what the server holds. */
    const forgetPointer = (conceptId: string): void =>
        setDrafts((current) => {
            const {
                location: _location,
                endpoint: _endpoint,
                sampleBody: _sampleBody,
                ...rest
            } = current[conceptId] ?? {}
            return { ...current, [conceptId]: rest }
        })
    return {
        draftOf,
        write: (conceptId, key, value) => {
            clearProblem(key)
            setDrafts((current) => ({
                ...current,
                [conceptId]: { ...current[conceptId], [key]: value },
            }))
        },
        savePointer: (conceptId, onDone) => {
            const draft = draftOf(conceptId)
            run(
                conceptId,
                POINTER_FIELDS,
                () =>
                    setConcept.trigger({
                        projectId,
                        conceptId,
                        location: orNull(draft.location),
                        endpoint: orNull(draft.endpoint),
                        sampleBody: orNull(draft.sampleBody),
                        locale,
                    }),
                () => {
                    forgetPointer(conceptId)
                    onDone?.()
                },
            )
        },
        explain: (conceptId, onDone) => {
            const draft = draftOf(conceptId)
            run(
                conceptId,
                EXPLAIN_FIELDS,
                () =>
                    explainConcept.trigger({
                        projectId,
                        conceptId,
                        location: draft.location,
                        excerpt: draft.excerpt,
                        explanation: draft.explanation,
                        locale,
                    }),
                onDone,
            )
        },
        pendingId,
        issue,
        problemOf,
    }
}
