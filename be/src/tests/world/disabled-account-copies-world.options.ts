import type { ProviderToken } from "@starci/test-world"
import type { DynamicModule } from "@nestjs/common"
import type { FakeIds } from "@starci/jest-preset"
import { CareerDisabledAccountsMessageModule } from "@features/reactors/career-disabled-accounts"
import { CommerceDisabledAccountsMessageModule } from "@features/reactors/commerce-disabled-accounts"
import { LearningDisabledAccountsMessageModule } from "@features/reactors/learning-disabled-accounts"
import { AccountDisabledEvent, type AccountDisabledPayload } from "@modules/events/identity"
import { AppBusModule, BUS_TRANSPORT, type DomainEventEnvelope, type MessageTransportAdapter } from "@modules/integrations/bus"
import { CLOCK, type Clock } from "@modules/platform/clock"
import { CqrsModule } from "@modules/platform/cqrs"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { eachInOrder } from "@modules/platform/primitives"
import {
    CareerDisabledAccountsProjection,
    CareerDisabledAccountsProjectionModule,
} from "@modules/projections/career-disabled-accounts"
import {
    CommerceDisabledAccountsProjection,
    CommerceDisabledAccountsProjectionModule,
} from "@modules/projections/commerce-disabled-accounts"
import { CoreDisabledAccountsProjection, CoreDisabledAccountsProjectionModule } from "@modules/projections/core-disabled-accounts"

/** The relay sleeps in the world: a spec hands each announcement to the transport itself, as identity-worker's relay does. */
const NEVER_BY_ITSELF_MS = 3_600_000

class DisabledAccountCopiesWorldModule {}

/** The bus and the three copies of the disabled accounts, each fed by its own reactor, as career-, commerce- and learning-worker compose them. */
export const disabledAccountCopiesWorldModule = (): DynamicModule => ({
    module: DisabledAccountCopiesWorldModule,
    imports: [
        AppBusModule.register({ isGlobal: true, schema: "public", connection: CORE_ENTITY_MANAGER, pollIntervalMs: NEVER_BY_ITSELF_MS }),
        CqrsModule.register({ isGlobal: true }),
        CareerDisabledAccountsProjectionModule.register({ isGlobal: true }),
        CommerceDisabledAccountsProjectionModule.register({ isGlobal: true }),
        CoreDisabledAccountsProjectionModule.register({ isGlobal: true }),
        CareerDisabledAccountsMessageModule.register({}),
        CommerceDisabledAccountsMessageModule.register({}),
        LearningDisabledAccountsMessageModule.register({}),
    ],
})

/** What a helper needs of a `{ modules }` world. */
interface ResolvesProviders {
    resolve<TProvider>(token: ProviderToken<TProvider>): TProvider
}

/** The transport the bus hands envelopes to; publishing a batch on it delivers to every consumer, as a redelivery does. */
export const transportOf = (world: ResolvesProviders): MessageTransportAdapter => world.resolve<MessageTransportAdapter>(BUS_TRANSPORT)

/** The world's clock: the copies judge a ban's end by it. */
export const clockOf = (world: ResolvesProviders): Clock => world.resolve<Clock>(CLOCK)

/** One announcement of identity, as its outbox carries it to every service. */
export const announcementOf = (world: ResolvesProviders, ids: FakeIds, payload: AccountDisabledPayload): DomainEventEnvelope => ({
    id: ids.next(),
    topic: AccountDisabledEvent.topic,
    version: AccountDisabledEvent.version,
    payload,
    dedupeKey: `${payload.accountId}:${payload.revision}`,
    correlationId: ids.next(),
    occurredAt: clockOf(world).now().toISOString(),
})

/** The career, commerce and core copies, in that order. */
const copiesOf = (world: ResolvesProviders) => [
    world.resolve(CareerDisabledAccountsProjection),
    world.resolve(CommerceDisabledAccountsProjection),
    world.resolve(CoreDisabledAccountsProjection),
]

/** Whether the career, commerce and core copies, in that order, hold the account as disabled now. */
export const disabledIn = async (world: ResolvesProviders, accountId: string): Promise<ReadonlyArray<boolean>> => {
    const answers: Array<boolean> = []
    await eachInOrder(copiesOf(world), async (copy) => {
        answers.push(await copy.getIsDisabled(accountId))
    })
    return answers
}

/** One result a spy recorded: the promise its call answered. */
interface RecordedResult {
    readonly value: unknown
}

/**
 * Makes career's copy fail the next announcement, as a database that is down does, and answers a wait for the writes of commerce
 * and core: the transport refuses as soon as one consumer fails while the others go on.
 */
export const careerDownOnce = (world: ResolvesProviders): (() => Promise<unknown>) => {
    jest.spyOn(world.resolve(CareerDisabledAccountsProjection), "recomputeAccount").mockRejectedValueOnce(
        new Error("the career database is down"),
    )
    const others = [
        jest.spyOn(world.resolve(CommerceDisabledAccountsProjection), "recomputeAccount"),
        jest.spyOn(world.resolve(CoreDisabledAccountsProjection), "recomputeAccount"),
    ]
    return () => Promise.all(others.flatMap((spy) => spy.mock.results.map((result: RecordedResult) => result.value)))
}
