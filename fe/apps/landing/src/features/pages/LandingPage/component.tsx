import { Hero, Page, Section, Stack } from "@starci/grammar/common"

/** One of the areas of the product as the landing names it. */
export type LandingArea = {
    readonly id: string
    readonly title: string
    readonly description: string
    /** Where the area opens in the product app. */
    readonly href: string
}

/** The words and the link the page shows, already resolved. */
export type LandingPageBaseView = {
    readonly title: string
    readonly lede: string
    readonly openApp: string
    readonly areasTitle: string
    readonly areas: ReadonlyArray<LandingArea>
    /** The origin of the product app: the landing hands the reader over to it. */
    readonly appHref: string
}

/** Props for {@link LandingPageBase}. */
export type LandingPageBaseProps = {
    /** The words and the link the page shows, already resolved. */
    readonly props: LandingPageBaseView
}

/** Draw the public front door: what the product is and for whom, the one way into the product app, and its three areas. */
export const LandingPageBase = (props: LandingPageBaseProps) => (
    <Page measure="reading">
        <Stack gap="region">
            <Hero
                title={props.props.title}
                description={props.props.lede}
                primaryAction={{ label: props.props.openApp, href: props.props.appHref, endArrow: true }}
            />
            <Section
                kind="list"
                layout="settings"
                title={props.props.areasTitle}
                headingLevel={2}
                empty={null}
                items={props.props.areas.map((area) => ({
                    id: area.id,
                    title: area.title,
                    description: area.description,
                    href: area.href,
                }))}
            />
        </Stack>
    </Page>
)
