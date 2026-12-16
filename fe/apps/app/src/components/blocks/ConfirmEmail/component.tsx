import { Alert, Button, Spinner, Stack, SurfaceCard } from "@starci/grammar/common"
import { ArtImage, AuthCardHeading, AuthLinkNotice, areaArt } from "@starci-next/ui"

/** Facts shown when the confirmation link has expired or been spent. */
export interface ConfirmEmailExpiredFacts {
    readonly once: string
    readonly expires: string
    readonly again: string
}

/** Resolved view data for {@link ConfirmEmailBase}. */
export interface ConfirmEmailData {
    readonly title: string
    readonly text: string
    readonly artKind: "milestone" | "auth"
    readonly staticsBase: string
    readonly isWorking: boolean
    readonly failureTitle: string | undefined
    readonly signInLabel: string
    readonly signInHref: string
    readonly expiredFacts: ConfirmEmailExpiredFacts | undefined
}

/** Props for {@link ConfirmEmailBase}. */
export interface ConfirmEmailBaseProps {
    readonly props: ConfirmEmailData
}

/** The card the emailed confirmation link opens: what the link came to in words, and the way on to sign in. */
export const ConfirmEmailBase = (props: ConfirmEmailBaseProps) => {
    const art = <ArtImage asset={areaArt(props.props.artKind)} base={props.props.staticsBase} />
    return (
        <SurfaceCard ariaLabel={props.props.title} measure="formCompact">
            {props.props.expiredFacts !== undefined ? (
                <AuthLinkNotice
                    art={art}
                    title={props.props.title}
                    text={props.props.text}
                    facts={props.props.expiredFacts}
                    actionLabel={props.props.signInLabel}
                    actionHref={props.props.signInHref}
                />
            ) : (
                <Stack gap="section">
                    {art}
                    <AuthCardHeading title={props.props.title} subtitle={props.props.text} level={1} />
                    {props.props.isWorking ? <Spinner label={props.props.text} /> : null}
                    {props.props.failureTitle === undefined ? null : (
                        <Alert tone="negative" title={props.props.failureTitle} />
                    )}
                    {props.props.isWorking ? null : (
                        <Button variant="primary" width="fill" href={props.props.signInHref}>
                            {props.props.signInLabel}
                        </Button>
                    )}
                </Stack>
            )}
        </SurfaceCard>
    )
}
