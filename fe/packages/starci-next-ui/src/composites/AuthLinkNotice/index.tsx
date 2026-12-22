import { Button, Stack } from "@starci/grammar/common"
import { AuthCardHeading } from "../AuthCardHeading"

/** Props for {@link AuthLinkNotice}. */
type AuthLinkNoticeProps = {
    readonly title: string
    /** Why the link is no good and how a new one is had. */
    readonly text: string
    readonly actionLabel: string
    readonly actionHref: string
}

/** A link that was used, has expired or is incomplete: the verdict, why, and the way back, as words on the ground. */
export const AuthLinkNotice = (props: AuthLinkNoticeProps) => (
    <Stack gap="section">
        <AuthCardHeading title={props.title} subtitle={props.text} level={1} />
        <Button variant="primary" width="fill" href={props.actionHref}>
            {props.actionLabel}
        </Button>
    </Stack>
)
