import { defineConfigurableModule } from "@starci/nest-kit"
import type { CourseCliOptions } from "./course.options"

/** The configurable-module base of the course command group. */
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN, OPTIONS_TYPE } =
    defineConfigurableModule<CourseCliOptions>()
