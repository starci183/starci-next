import { Module } from "@nestjs/common"
import { AccountCliModule } from "./account/account.module"
import { CareerCliModule } from "./career/career.module"
import { ConfigurableModuleClass } from "./cli.module-definition"
import { CourseCliModule } from "./course/course.module"
import { EntitlementCliModule } from "./entitlement/entitlement.module"
import { HarnessCliModule } from "./harness/harness.module"
import { DataCliModule } from "./data/data.module"
import { McpCliModule } from "./mcp/mcp.module"
import { LessonCliModule } from "./lesson/lesson.module"
import { PracticeCliModule } from "./practice/practice.module"
import { PurchaseCliModule } from "./purchase/purchase.module"
import { QueuesModule } from "./queues/queues.module"
import { ReviewCliModule } from "./review/review.module"

@Module({
    imports: [
        LessonCliModule.register({}),
        PracticeCliModule.register({}),
        ReviewCliModule.register({}),
        CareerCliModule.register({}),
        CourseCliModule.register({}),
        AccountCliModule.register({}),
        EntitlementCliModule.register({}),
        HarnessCliModule.register({}),
        PurchaseCliModule.register({}),
        DataCliModule.register({}),
        McpCliModule.register({}),
        QueuesModule.register({}),
    ],
})
/** The cli feature root: every command group of the back end, compiled only into apps/cli. */
export class CliModule extends ConfigurableModuleClass {}
