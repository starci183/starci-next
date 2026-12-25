import type { ProviderToken } from "@starci/test-world"
import type { DynamicModule } from "@nestjs/common"
import { builder, mock } from "@starci/jest-preset"
import { EntitlementModule } from "@modules/domain/entitlement"
import { NotificationModule } from "@modules/domain/notification"
import { PurchaseModule } from "@modules/domain/purchase"
import { CareerNotificationsMessageModule } from "@features/reactors/career-notifications"
import { LearnerEntitlementsMessageModule } from "@features/reactors/learner-entitlements"
import {
    AppBusModule,
    BUS_TRANSPORT,
    OutboxRelayService,
    type DomainEventEnvelope,
    type MessageTransportAdapter,
} from "@modules/integrations/bus"
import { PayosModule, type PayosOptions } from "@modules/integrations/payos"
import { SepayModule, type SepayOptions } from "@modules/integrations/sepay"
import { Secret } from "@modules/platform/config"
import { CqrsModule } from "@modules/platform/cqrs"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import { LearnerEntitlementsProjectionModule } from "@modules/projections/learner-entitlements"

/** The SePay IPN secret key the deployment of the world holds. */
export const SEPAY_SECRET = "fake-sepay-ipn-secret"

/** The learner web origin the provider return addresses are built from. */
export const RETURN_BASE = "https://app.starci.test"

const sepayChannelOf = builder<SepayOptions>({
    secretKey: new Secret(SEPAY_SECRET),
    merchantId: "SP-TEST-MERCHANT",
    signingKey: new Secret("fake-sepay-signing-key"),
    checkoutUrl: "https://sandbox.pay.sepay.test/v1/checkout/init",
})

const payosChannelOf = builder<PayosOptions>({
    checksumKey: new Secret("fake-payos-checksum-key"),
    clientId: "payos-client-id",
    apiKey: new Secret("fake-payos-api-key"),
    apiBase: "https://api-merchant.payos.test",
    timeoutMs: 2000,
})

/** The network edge of the payOS merchant API: the premium worlds start no payOS checkout, so its double answers nothing. */
class HttpEdgeModule {}
const edge = mock<HttpClient>()
const edgeModule = (): DynamicModule => ({
    module: HttpEdgeModule,
    providers: [{ provide: HTTP_CLIENT, useFactory: (): HttpClient => edge }],
    exports: [HTTP_CLIENT],
})

/** The purchase capability over both rails and the entitlement capability, as the premium worlds compose them. */
export const premiumWorldModule = (): DynamicModule => ({
    ...PurchaseModule.register({ returnBaseUrl: RETURN_BASE }),
    imports: [
        EntitlementModule.register({}),
        NotificationModule.register({}),
        SepayModule.register({ channel: sepayChannelOf() }),
        { ...PayosModule.register({ channel: payosChannelOf() }), imports: [edgeModule()] },
    ],
})

/** The relay sleeps in the world: a spec passes the recorded events on itself, by draining it. */
const NEVER_BY_ITSELF_MS = 3_600_000

/** The premium world with learning behind it: what commerce records reaches learning's own consumers over an in-process bus. */
export const premiumLearningWorldModule = (): DynamicModule => {
    const premium = premiumWorldModule()
    return {
        ...premium,
        imports: [
            ...(premium.imports ?? []),
            AppBusModule.register({
                isGlobal: true,
                schema: "commerce",
                connection: CORE_ENTITY_MANAGER,
                pollIntervalMs: NEVER_BY_ITSELF_MS,
            }),
            CqrsModule.register({ isGlobal: true }),
            NotificationModule.register({ isGlobal: true }),
            LearnerEntitlementsProjectionModule.register({ isGlobal: true }),
            LearnerEntitlementsMessageModule.register({}),
            CareerNotificationsMessageModule.register({}),
        ],
    }
}

/** What a helper needs of a `{ modules }` world. */
interface ResolvesProviders {
    resolve<TProvider>(token: ProviderToken<TProvider>): TProvider
}

/** Passes the events commerce recorded on to learning's consumers, as the relay's next round would. */
export const passOnRecordedEvents = (world: ResolvesProviders): Promise<unknown> =>
    world.resolve(OutboxRelayService).drainOnce()

/** The envelopes one relay round carried, and how to hand the same ones over again. */
export interface PassedOnEvents {
    readonly envelopes: ReadonlyArray<DomainEventEnvelope>
    readonly redeliver: () => Promise<void>
}

/**
 * Passes the recorded events on and answers the envelopes the transport carried, with the transport, so a spec can hand the same
 * envelopes over again as a redelivery does.
 */
export const passOnAndKeep = async (world: ResolvesProviders): Promise<PassedOnEvents> => {
    const transport = world.resolve<MessageTransportAdapter>(BUS_TRANSPORT)
    const passedOn = jest.spyOn(transport, "publishBatch")
    await passOnRecordedEvents(world)
    const envelopes: ReadonlyArray<DomainEventEnvelope> = passedOn.mock.calls.flatMap(([batch]) => batch)
    return { envelopes, redeliver: () => transport.publishBatch(envelopes) }
}
