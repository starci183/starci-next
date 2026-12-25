import { useTranslations } from "next-intl"
import { useState } from "react"
import { useMutateBindHarnessBuildSwr } from "@/hooks/swr"
import { ApiFailure } from "@/modules/failure"
import { useRefusalToast } from "@/modules/toast"

/** What is wrong with the typed address: nothing was typed, or the server says it is not a repository. */
type BindProblem = "missing" | "failed" | undefined

/** The repository a build is bound to: the name being typed, where the bind stands and its commands. */
export type RepositoryBinding = {
    readonly repository: string
    readonly isBinding: boolean
    readonly bindProblem: BindProblem
    readonly isRepositoryOpen: boolean
    readonly openRepository: (isOpen: boolean) => void
    readonly changeRepository: (value: string) => void
    readonly bind: () => void
}

/** The bind dialog of a build: it closes once the repository is bound; a refused address stands on the field, any other refusal is a toast. */
export const useRepositoryBinding = (buildId: string, onBound: () => Promise<unknown>): RepositoryBinding => {
    const t = useTranslations("app.harness.build")
    const { refuse, closeLast } = useRefusalToast()
    const [repository, setRepository] = useState("")
    const [bindProblem, setBindProblem] = useState<BindProblem>(undefined)
    const [isRepositoryOpen, setIsRepositoryOpen] = useState(false)
    const binder = useMutateBindHarnessBuildSwr()
    return {
        repository,
        isBinding: binder.isMutating,
        bindProblem,
        isRepositoryOpen,
        openRepository: (isOpen) => {
            setBindProblem(undefined)
            setIsRepositoryOpen(isOpen)
        },
        changeRepository: (value) => {
            setRepository(value)
            setBindProblem(undefined)
        },
        bind: () => {
            // The button stays pressable: an empty field is said at the field when it is pressed.
            if (repository.trim() === "") {
                setBindProblem("missing")
                return
            }
            setBindProblem(undefined)
            closeLast()
            binder
                .trigger({ buildId, repository: repository.trim() })
                .then(() => {
                    setIsRepositoryOpen(false)
                    return onBound()
                })
                .catch((error: unknown) => {
                    if (error instanceof ApiFailure && error.code === "HARNESS_REPOSITORY_INVALID")
                        setBindProblem("failed")
                    else refuse({ title: t("repoRefused") })
                })
        },
    }
}
