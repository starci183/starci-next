import { NotificationInboxService, NotificationModule } from "@modules/domain/notification"
import { eachInOrder } from "@modules/platform/primitives"
import {
    CareerEntitlementsProjection,
    CareerEntitlementsProjectionModule,
} from "@modules/projections/career-entitlements"
import {
    LearnerEntitlementsProjection,
    LearnerEntitlementsProjectionModule,
} from "@modules/projections/learner-entitlements"
import { useTestWorld } from "../../world/use-test-world"

const IN_FEBRUARY = "2099-02-01T00:00:00.000Z"
const IN_MARCH = "2099-03-01T00:00:00.000Z"

/** The id of the event that carries one learner's change number `order`: a repeated delivery has the same one. */
const eventIdOf = (learnerId: string, order: number): string =>
    `2222222${order}-2222-4222-8222-${learnerId.slice(-12)}`

/** The instant of commerce's change number `order`; all of them are in the past, so a full refund has ended Premium. */
const at = (order: number): string => `2020-01-01T00:00:0${order}.000Z`

/** One change of commerce: until when Premium stands after it. A `bare` event carries none of the later fields. */
interface Change {
    readonly kind: "grant" | "revoke"
    readonly order: number
    readonly until: string | null
    readonly bare?: boolean
}

const FIRST: Change = { kind: "grant", order: 1, until: IN_FEBRUARY }
const SECOND: Change = { kind: "grant", order: 2, until: IN_MARCH }
const REFUND_OF_ONE: Change = { kind: "revoke", order: 3, until: IN_FEBRUARY }
const REFUND_OF_BOTH: Change = { kind: "revoke", order: 4, until: at(4) }
const BOUGHT_AGAIN: Change = { kind: "grant", order: 5, until: IN_MARCH }

const bare = (change: Change): Change => ({ ...change, bare: true })

interface Scenario {
    readonly name: string
    readonly changes: ReadonlyArray<Change>
    readonly inFebruary: boolean
    /** The notices the learner has afterwards, sorted. */
    readonly notices: ReadonlyArray<string>
}

const SCENARIOS: ReadonlyArray<Scenario> = [
    { name: "one of two orders refunded", changes: [FIRST, SECOND, REFUND_OF_ONE], inFebruary: true, notices: ["premium.activated", "premium.activated", "premium.revoked"] },
    { name: "both orders refunded", changes: [FIRST, SECOND, REFUND_OF_ONE, REFUND_OF_BOTH], inFebruary: false, notices: ["premium.activated", "premium.activated", "premium.revoked", "premium.revoked"] },
    { name: "every event delivered twice", changes: [FIRST, FIRST, REFUND_OF_ONE, REFUND_OF_ONE], inFebruary: true, notices: ["premium.activated", "premium.revoked"] },
    { name: "the events in reversed order", changes: [REFUND_OF_ONE, SECOND, FIRST], inFebruary: true, notices: ["premium.revoked"] },
    { name: "a late grant after a full refund", changes: [FIRST, REFUND_OF_BOTH, SECOND], inFebruary: false, notices: ["premium.activated", "premium.revoked"] },
    { name: "a late refund after a new purchase", changes: [FIRST, BOUGHT_AGAIN, REFUND_OF_BOTH], inFebruary: true, notices: ["premium.activated", "premium.activated", "premium.revoked"] },
    { name: "events without the later fields", changes: [bare(FIRST), bare(REFUND_OF_BOTH)], inFebruary: false, notices: ["premium.activated", "premium.revoked"] },
    { name: "the same reversed", changes: [bare(REFUND_OF_BOTH), bare(FIRST)], inFebruary: false, notices: ["premium.revoked"] },
]

const LEARNERS = SCENARIOS.map((_scenario, index) => `40000000-0000-4000-8000-00000000000${index}`)

interface GrantInput {
    readonly learnerId: string
    readonly sourceEventId: string
    readonly changedAt: string | null
    readonly startsAt: string
    readonly endsAt: string | null
}

interface RevokeInput extends Omit<GrantInput, "startsAt"> {
    readonly revokedAt: string
}

/** What both projections answer to. */
interface Projection {
    readonly recomputeGrant: (input: GrantInput) => Promise<void>
    readonly recomputeRevoke: (input: RevokeInput) => Promise<void>
    readonly getHasActiveEntitlement: (learnerId: string) => Promise<boolean>
}

const apply = (projection: Projection, learnerId: string, change: Change): Promise<void> => {
    const base = { learnerId, sourceEventId: eventIdOf(learnerId, change.order), changedAt: change.bare === true ? null : at(change.order) }
    return change.kind === "grant"
        ? projection.recomputeGrant({ ...base, startsAt: at(change.order), endsAt: change.until })
        : projection.recomputeRevoke({
              ...base,
              revokedAt: at(change.order),
              endsAt: change.bare === true ? null : change.until,
          })
}

/**
 * Entitlement order (integration): learning and career hold Premium by commerce's order of the changes, whatever order the events
 * arrive in and however often, over the real tables both projections write.
 */
describe("the order of entitlement changes (integration)", () => {
    const world = useTestWorld({
        modules: [
            () => ({
                ...LearnerEntitlementsProjectionModule.register({}),
                imports: [NotificationModule.register({})],
            }),
            () => CareerEntitlementsProjectionModule.register({}),
        ],
    })

    it.each(SCENARIOS.map((scenario, index) => ({ ...scenario, learnerId: LEARNERS[index] ?? "" })))(
        "holds the right Premium after $name",
        async ({ changes, inFebruary, learnerId, notices }) => {
            const projections: ReadonlyArray<Projection> = [
                world.resolve(LearnerEntitlementsProjection),
                world.resolve(CareerEntitlementsProjection),
            ]
            await eachInOrder(projections, async (projection) => {
                await eachInOrder(changes, (change) => apply(projection, learnerId, change))

                await expect(projection.getHasActiveEntitlement(learnerId)).resolves.toBe(inFebruary)
            })
            const told = await world.resolve(NotificationInboxService).page(learnerId, {})
            expect(told.items.map((item) => item.kind).toSorted((left, right) => left.localeCompare(right))).toEqual(notices)
        },
    )
})
