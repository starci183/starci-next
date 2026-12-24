import { Module } from "@nestjs/common"
import { RecordHarnessResultHandler } from "./application/record-harness-result.handler"
import { RecordLessonRunHandler } from "./application/record-lesson-run.handler"
import { ConfigurableModuleClass } from "./relay-results.module-definition"

@Module({
    providers: [RecordHarnessResultHandler, RecordLessonRunHandler],
})
/** Application module of the relay-results reactor feature. */
export class RelayResultsModule extends ConfigurableModuleClass {}
