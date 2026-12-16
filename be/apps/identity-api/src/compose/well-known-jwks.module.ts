import { Module } from "@nestjs/common"
import { WellKnownJwksController } from "./well-known-jwks.controller"

@Module({ controllers: [WellKnownJwksController] })
/** Registers the `/.well-known/jwks.json` discovery route alongside `/auth/*`. */
export class WellKnownJwksHttpModule {}
