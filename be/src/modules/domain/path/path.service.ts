import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { PathError, PathErrorCode } from "./errors/path.error"
import { PATH_DEFINITIONS, definitionOf } from "./path-catalog.policy"
import { activeOf, viewOf } from "./path-view.policy"
import type { PathActiveResult, PathCatalogView, PathChosen, PathLocale } from "./path.contracts"
import { PathChoiceEntity } from "./persistence/entities/path-choice.entity"

/** Optional learner identifier when reading the path catalog for a guest or signed-in learner. */
export type OptionalPathLearnerId = string | undefined

@Injectable()
/**
 * Outcome paths (the goal layer): the catalog of the five outcome paths, defined in code, and the one path each learner follows. The learner may
 * follow no path, and switching keeps every other record of the learner. This capability holds no streak and no experience.
 */
export class PathService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** The five paths in the asked locale with the id of the one the learner follows, or null (a guest follows none). */
    async catalog(learnerId: OptionalPathLearnerId, locale: PathLocale): Promise<PathCatalogView> {
        const row = learnerId === undefined ? null : await this.choiceOf(learnerId)
        return {
            activePathId: row === null ? null : row.activePathId,
            paths: PATH_DEFINITIONS.map((definition) => viewOf(definition, locale)),
        }
    }

    /** The path the learner follows with its next steps, or null when none is chosen. */
    async active(learnerId: string, locale: PathLocale): Promise<PathActiveResult> {
        const row = await this.choiceOf(learnerId)
        const definition = row === null ? null : definitionOf(row.activePathId)
        return definition === null ? null : activeOf(definition, locale)
    }

    /** Sets the path the learner follows; an id outside the catalog is PATH_NOT_FOUND. The same path again keeps the first time. */
    async choose(learnerId: string, pathId: string): Promise<PathChosen> {
        const definition = definitionOf(pathId)
        if (definition === null) throw new PathError({ code: PathErrorCode.NotFound })
        const now = this.clock.now()
        const nowIso = now.toISOString()
        const existing = await this.choiceOf(learnerId)
        if (existing === null) {
            const saved = await this.entityManager.save(PathChoiceEntity, {
                learnerId,
                activePathId: definition.id,
                chosenAt: now,
                history: [{ pathId: definition.id, chosenAt: nowIso }],
            })
            return { activePathId: saved.activePathId, chosenAt: saved.chosenAt.toISOString() }
        }
        if (existing.activePathId === definition.id) {
            return { activePathId: existing.activePathId, chosenAt: existing.chosenAt.toISOString() }
        }
        existing.activePathId = definition.id
        existing.chosenAt = now
        existing.history = [...existing.history, { pathId: definition.id, chosenAt: nowIso }]
        const saved = await this.entityManager.save(PathChoiceEntity, existing)
        return { activePathId: saved.activePathId, chosenAt: saved.chosenAt.toISOString() }
    }

    private choiceOf(learnerId: string): Promise<PathChoiceEntity | null> {
        return this.entityManager.findOne(PathChoiceEntity, { where: { learnerId } })
    }
}
