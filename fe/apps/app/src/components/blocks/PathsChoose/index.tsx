"use client"

import { useLocale } from "next-intl"
import { useSession } from "@/hooks/auth"
import { pathsScreenOf, usePathChoice, usePathsLabels, usePathWords, type PathsLabelSet } from "@/hooks/paths"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryOutcomePathsSwr } from "@/hooks/swr"
import { APP_ROUTES } from "@/modules/routes"
import type { DataSlot } from "@/modules/types"
import { PATHS_PLACEHOLDER, PathsChooseBase, type PathsScreenView } from "./component"

/** Props for {@link PathsChoose}. */
type PathsChooseProps = {
    /** The path the address opens the screen on, or undefined for the cards alone. */
    readonly openPathId?: string
}

/** The slot of the goal screen: a catalog that answered no path is an empty one. */
const pathsSlotOf = (slot: DataSlot<PathsScreenView>): DataSlot<PathsScreenView> =>
    "items" in slot && slot.items.cards.length === 0 ? { isEmpty: true } : slot

/** The words of the screen; a guest reads on the command itself that following a path starts with signing in. */
const labelsFor = (isGuest: boolean, labels: PathsLabelSet): PathsLabelSet =>
    isGuest ? { ...labels, dialog: { ...labels.dialog, choose: labels.guestChoose } } : labels

/** The connected goal screen: anyone reads the outcome paths and their detail; following one is saved for a signed-in learner. */
export const PathsChoose = (props: PathsChooseProps) => {
    const locale = useLocale()
    const read = useQueryOutcomePathsSwr(locale)
    const words = usePathWords()
    const choice = usePathChoice(read, props.openPathId)
    const switchTo = read.data?.paths.find((path) => path.pathId === choice.confirmId)?.title
    const labels = labelsFor(useSession().status === "signed-out", usePathsLabels(switchTo))
    return (
        <PathsChooseBase
            props={{
                slot: pathsSlotOf(mapSlot(slotOfSwr(read), (paths) => pathsScreenOf(paths, words))),
                placeholder: PATHS_PLACEHOLDER,
                slotLabels: { ...useSlotLabels()(labels.empty), error: labels.errorTitle },
                errorText: labels.errorText,
                homeHref: APP_ROUTES.home,
                labels,
                openId: choice.openId,
                confirmId: choice.confirmId,
                hasActive: choice.hasActive,
                isPending: choice.isPending,
                status: choice.status,
            }}
            on={{
                retry: () => void read.mutate(),
                view: choice.view,
                viewClose: choice.viewClose,
                choose: choice.choose,
                confirm: choice.confirm,
                cancel: choice.cancel,
            }}
        />
    )
}
