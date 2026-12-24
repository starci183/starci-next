import type { DynamicModule, Type } from "@nestjs/common"
import { ProfileExperienceMessageModule } from "@features/reactors/profile-experience"
import { ProfileExperienceProjectionModule } from "@modules/projections/profile-experience"

/** The event reactors of identity-worker: consumes `career.experience-changed` to keep the read model of the public CV current. */
export const reactorsModules = (): Array<Type<unknown> | DynamicModule> => [
    ProfileExperienceProjectionModule.register({ isGlobal: true }),
    ProfileExperienceMessageModule,
]
