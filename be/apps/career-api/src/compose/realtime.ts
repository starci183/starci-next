import type { DynamicModule, Type } from "@nestjs/common"
import { RelayDeviceWebsocketModule } from "@features/realtime/relay-device"

/** The realtime transport of career-api: the push-only `/socket.io` device hub for `starci-relay` CLI. */
export const realtimeModules = (): Array<Type<unknown> | DynamicModule> => [RelayDeviceWebsocketModule.register({})]
