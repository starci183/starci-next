import type { Type } from "@nestjs/common"
import type { ModuleFactory } from "@starci/test-world"
import { AttemptProofService } from "@modules/domain/attempt"
import { StreakModule } from "@modules/domain/streak"
import { attemptModules } from "./attempt-world.options"

/** The modules of the incident streak world: the attempts beside the streak, global as learning-api registers it. */
export const incidentStreakModules: ReadonlyArray<ModuleFactory> = [
    () => StreakModule.register({ isGlobal: true }),
    ...attemptModules,
]

/** What a booted world resolves providers with. */
export interface IncidentWorldResolver {
    /** Answers the provider registered under the class. */
    resolve<TProvider>(token: Type<TProvider>): TProvider
}

/** The service that records the incident scores of a booted world. */
export const incidentProofsOf = (world: IncidentWorldResolver): AttemptProofService => world.resolve(AttemptProofService)
