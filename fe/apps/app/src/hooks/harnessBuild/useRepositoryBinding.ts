import { useState } from "react"
import { useMutateBindHarnessBuildSwr } from "@/hooks/swr"

/** Why the repository could not be bound: nothing was typed, or the server refused it. */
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

/** The bind dialog of a build: it closes once the repository is bound and the build is read again. */
export const useRepositoryBinding = (buildId: string, onBound: () => Promise<unknown>): RepositoryBinding => {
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
            binder
                .trigger({ buildId, repository: repository.trim() })
                .then(() => {
                    setIsRepositoryOpen(false)
                    return onBound()
                })
                .catch(() => setBindProblem("failed"))
        },
    }
}
