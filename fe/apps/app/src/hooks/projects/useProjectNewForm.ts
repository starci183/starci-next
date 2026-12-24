"use client"

import { isGithubRepository } from "@starci-next/ui"
import { useLocale } from "next-intl"
import { useState } from "react"
import { useMutateCreateProjectSwr, useMutateUpdateProjectSwr, type CreateProjectResult } from "@/hooks/swr"
import { NO_TRACK, projectIssueOf, type ProjectIssue } from "./projects.shared"

/** The fields of the new-project form, as the learner typed them. */
export type ProjectNewValues = {
    readonly name: string
    readonly kind: string
    readonly track: string
    readonly repoUrl: string
    readonly deployedUrl: string
}

const EMPTY: ProjectNewValues = {
    name: "",
    kind: "app",
    track: NO_TRACK,
    repoUrl: "",
    deployedUrl: "",
}

/** What the new-project form holds and does. */
export type ProjectNewForm = {
    readonly values: ProjectNewValues
    readonly set: (key: keyof ProjectNewValues, value: string) => void
    readonly submit: () => void
    readonly isPending: boolean
    readonly issue: ProjectIssue
    /** Whether the last submit was held back because the repo field is not the address of a GitHub repository. */
    readonly isRepoRefused: boolean
    /** Whether the last submit was held back because the project has no name yet. */
    readonly isNameMissing: boolean
    /** The project just created with its CI secret, or undefined before the create. */
    readonly created: CreateProjectResult | undefined
}

/** The state and the create command of the new-project form. */
export const useProjectNewForm = (): ProjectNewForm => {
    const locale = useLocale()
    const create = useMutateCreateProjectSwr()
    const update = useMutateUpdateProjectSwr()
    const [values, setValues] = useState<ProjectNewValues>(EMPTY)
    const [issue, setIssue] = useState<ProjectIssue>("none")
    const [isRepoRefused, setIsRepoRefused] = useState(false)
    const [isNameMissing, setIsNameMissing] = useState(false)
    const [created, setCreated] = useState<CreateProjectResult | undefined>(undefined)
    const submit = (): void => {
        setIssue("none")
        const repoUrl = values.repoUrl.trim()
        const isRefused = repoUrl !== "" && !isGithubRepository(repoUrl)
        const isUnnamed = values.name.trim() === ""
        setIsRepoRefused(isRefused)
        setIsNameMissing(isUnnamed)
        if (isRefused || isUnnamed) return
        create
            .trigger({
                name: values.name,
                kind: values.kind === "agent" ? "agent" : "app",
                // The check set is fixed by the content, so the form asks for no topic, language or stack; the door stores them empty.
                topic: "",
                language: "",
                stack: "",
                track: values.track === NO_TRACK ? null : values.track,
                repoUrl: repoUrl === "" ? null : repoUrl,
                locale,
            })
            .then(async (result) => {
                // The create door takes no deploy address: the address the learner typed is saved on the project just created.
                if (values.deployedUrl.trim() !== "") {
                    // A refused address never loses the project or its secret: it is saved again from the project page.
                    await update
                        .trigger({
                            projectId: result.project.id,
                            name: null,
                            topic: null,
                            language: null,
                            stack: null,
                            repoUrl: null,
                            deployedUrl: values.deployedUrl.trim(),
                            locale,
                        })
                        .catch(() => setIssue("deployedMissing"))
                }
                setCreated(result)
            })
            .catch((error: unknown) => setIssue(projectIssueOf(error)))
    }
    return {
        values,
        set: (key, value) => {
            if (key === "repoUrl") setIsRepoRefused(false)
            if (key === "name") setIsNameMissing(false)
            setValues((current) => ({ ...current, [key]: value }))
        },
        submit,
        isPending: create.isMutating || update.isMutating,
        issue,
        isRepoRefused,
        isNameMissing,
        created,
    }
}
