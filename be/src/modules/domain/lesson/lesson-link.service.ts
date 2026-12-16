import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import type { LessonLocale } from "./lesson.contracts"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"

/** A live lesson a module slug leads to. */
export interface LessonModuleLink {
    /** The lesson id. */
    readonly lessonId: string
    /** The topic the lesson sits under. */
    readonly topic: string
    /** The title in the asked locale. */
    readonly title: string
}

/** The live lessons of each module slug. */
export interface LessonModuleLinks {
    readonly [moduleRef: string]: ReadonlyArray<LessonModuleLink>
}

@Injectable()
/** Finds the live lessons that came from the V1 course modules other parts name, so they can link back to Essentials. */
export class LessonLinkService {
    constructor(@InjectEntityManagerOf("core") private readonly entityManager: EntityManager) {}

    /** The live lessons of each module slug, titled in one locale; a slug with no live lesson is absent from the answer. */
    async ofModules(moduleRefs: ReadonlyArray<string>, locale: LessonLocale): Promise<LessonModuleLinks> {
        if (moduleRefs.length === 0) return {}
        const versions = await this.entityManager
            .createQueryBuilder(LessonVersionEntity, "v")
            .where("v.status = :status", { status: "published" })
            .andWhere("v.sourceKey IS NOT NULL")
            .orderBy("v.sortIndex", "ASC")
            .addOrderBy("v.lessonId", "ASC")
            .take(LIST_ROWS_MAX)
            .getMany()
        const links: Record<string, Array<LessonModuleLink>> = {}
        for (const moduleRef of moduleRefs) {
            const needle = `/modules/${moduleRef}/contents/`
            for (const version of versions) {
                if (version.sourceKey?.includes(needle) !== true) continue
                const list = links[moduleRef] ?? []
                list.push({
                    lessonId: version.lessonId,
                    topic: version.topic,
                    title: version.titles[locale] ?? "",
                })
                links[moduleRef] = list
            }
        }
        return links
    }
}
