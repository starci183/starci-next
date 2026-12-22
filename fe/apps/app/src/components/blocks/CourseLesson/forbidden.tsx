import { EmptyNotice } from "@starci/grammar/common"
import type { CourseLessonBaseProps } from "@/modules/types"

/** What the notice of a refused lesson reads: the props of its block. */
type LessonForbiddenProps = CourseLessonBaseProps

/** A lesson that may not be read is the whole page: one notice that holds the way out, for a guest or a learner without Premium. */
export const LessonForbidden = (props: LessonForbiddenProps) => {
    const { slotLabels, labels, isGuest, signInHref, plansHref } = props.props
    return (
        <EmptyNotice
            scope="page"
            isError
            reason="forbidden"
            message={isGuest ? labels.forbidden : slotLabels.forbidden}
            {...(isGuest ? {} : { description: labels.forbidden })}
            secondary={{ label: isGuest ? labels.signIn : labels.upgrade, href: isGuest ? signInHref : plansHref }}
        />
    )
}
