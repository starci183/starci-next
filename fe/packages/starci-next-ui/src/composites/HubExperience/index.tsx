import { Cluster, Link, Stack, SurfaceCard, Text } from "@starci/grammar/common"

/** The experience of the learner at a glance, every word resolved. */
export type HubExperienceView = {
    readonly title: string
    readonly verifiedLabel: string
    readonly verified: number
    readonly pendingLabel: string
    readonly pending: number
    readonly moreLabel: string
    readonly moreHref: string
}

/** What one count is given. */
type CountProps = { readonly label: string; readonly count: number }

/** One stored count as a small figure over its name. */
const Count = (props: CountProps) => (
    <Stack gap="identity">
        <Text as="p" role="figure">
            {String(props.count)}
        </Text>
        <Text role="caption">{props.label}</Text>
    </Stack>
)

/** What the experience card is given. */
type HubExperienceProps = { readonly view: HubExperienceView; readonly isLoading?: boolean }

/** The experience card of the aside: the verified and the awaiting counts as two small figures, and the head link to the full list. */
export const HubExperience = (props: HubExperienceProps) => (
    <SurfaceCard
        label={props.view.title}
        headingLevel={2}
        labelEnd={
            <Link href={props.view.moreHref} variant="head">
                {props.view.moreLabel}
            </Link>
        }
        {...(props.isLoading === true ? { isLoading: true } : {})}
    >
        <Cluster gap="section">
            <Count label={props.view.verifiedLabel} count={props.view.verified} />
            <Count label={props.view.pendingLabel} count={props.view.pending} />
        </Cluster>
    </SurfaceCard>
)
