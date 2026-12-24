import { Module } from "@nestjs/common"
import { RecomputeProfileExperienceHandler } from "./application/recompute-profile-experience.handler"
import { ConfigurableModuleClass } from "./profile-experience.module-definition"

@Module({ providers: [RecomputeProfileExperienceHandler] })
/** Application module of the profile-experience reactor feature. */
export class ProfileExperienceModule extends ConfigurableModuleClass {}
