import { HarnessRelayResultProjectionEntity } from "../../harness-relay-result.projection-entity"
import { LessonRelayRunProjectionEntity } from "../../lesson-relay-run.projection-entity"

/** TypeORM entity list for the `relay-results` projection. */
export const relayResultsEntities: ReadonlyArray<
    typeof HarnessRelayResultProjectionEntity | typeof LessonRelayRunProjectionEntity
> = [HarnessRelayResultProjectionEntity, LessonRelayRunProjectionEntity]
