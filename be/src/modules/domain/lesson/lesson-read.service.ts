import { Injectable, Optional } from "@nestjs/common"
import { In, type EntityManager } from "typeorm"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { LessonError, LessonErrorCode } from "./errors/lesson.error"
import { LessonEntitlementService } from "./lesson-entitlement.service"
import type { LessonDifficulty } from "./lesson.contracts"
import type { CatalogRow, RelatedTopicRow, TopicLessonRow, TopicRow, VersionRow } from "./persistence/lesson.rows"
import { LessonTopicEntity } from "./persistence/entities/lesson-topic.entity"
import { LessonVersionEntity } from "./persistence/entities/lesson-version.entity"
import type {
    LessonArchiveParams,
    LessonArchiveView,
    LessonCatalogFilter,
    LessonCatalogItemView,
    LessonLookupParams,
    LessonOpenerAnswersParams,
    LessonOpenerAnswerView,
    LessonReadParams,
    LessonView,
} from "./lesson-read.contracts"
import { DEFAULT_LESSON_ESSENTIAL_FREE_PARTS, openLessonEssentialPartsOf } from "./lesson-essential-part.policy"
import { choiceOptionId, openerActivityId } from "./lesson-essential.contracts"
import { workspaceVariantOf } from "./lesson-workspace.policy"
import { workspaceEntriesOf, zipOf } from "./workspace-archive.policy"
import { toTopicView } from "./lesson-topic.mapper"
import type { LessonTopicParams, LessonTopicView } from "./lesson-topic-view.contracts"
import { toCatalogItem, toLessonView } from "./lesson-view.mapper"

const difficultyOf = (raw: string): LessonDifficulty =>
    raw === "foundation" || raw === "advanced" ? raw : "intermediate"

const toVersionRow = (entity: LessonVersionEntity, topicTitle: string): VersionRow => ({
    lesson_id: entity.lessonId,
    version: entity.version,
    category: entity.category,
    lesson_group: entity.group,
    topic: entity.topic,
    topic_title: topicTitle,
    difficulty: difficultyOf(entity.difficulty),
    minutes_read: entity.minutesRead,
    implementation: entity.implementation,
    content: entity.content,
})

const toTopicRow = (entity: LessonTopicEntity): TopicRow => ({
    topic: entity.topic,
    title: entity.title,
    source_note: entity.sourceNote,
    description: entity.description,
    prerequisites: entity.prerequisites,
    related: entity.related,
    path: entity.path,
})

@Injectable()
/** Serves the learner-facing reads of the live lessons: the catalog and one lesson's public projection. */
export class LessonReadService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @Optional() private readonly entitlements?: LessonEntitlementService,
    ) {}

    /** Lists the live lessons in catalog order, titled in the asked locale and narrowed by the filters the caller gave. */
    async catalog(filter: LessonCatalogFilter): Promise<ReadonlyArray<LessonCatalogItemView>> {
        if (filter.provider !== null) return []
        const qb = this.entityManager
            .createQueryBuilder(LessonVersionEntity, "v")
            .where("v.status = :status", { status: "published" })
        if (filter.category !== null) qb.andWhere("v.category = :category", { category: filter.category })
        if (filter.difficulty !== null) qb.andWhere("v.difficulty = :difficulty", { difficulty: filter.difficulty })
        if (filter.language !== null) qb.andWhere("v.implementation = :language", { language: filter.language })
        if (filter.group !== null) qb.andWhere("v.group = :group", { group: filter.group })
        if (filter.topic !== null) qb.andWhere("v.topic = :topic", { topic: filter.topic })
        const versions = await qb
            .orderBy("v.sortIndex", "ASC")
            .addOrderBy("v.lessonId", "ASC")
            .take(LIST_ROWS_MAX)
            .getMany()
        const query = filter.q?.trim().toLowerCase() ?? ""
        const matched =
            query === ""
                ? versions
                : versions.filter((v) => {
                      const title = v.titles[filter.locale] ?? ""
                      const description = v.descriptions[filter.locale] ?? ""
                      return `${title} ${description}`.toLowerCase().includes(query)
                  })
        if (matched.length === 0) return []
        const topics = await this.entityManager.find(LessonTopicEntity, {
            where: { topic: In([...new Set(matched.map((v) => v.topic))]) },
            take: LIST_ROWS_MAX,
        })
        const topicTitles = new Map(topics.map((t) => [t.topic, t.title]))
        return matched.map((v) => {
            const row: CatalogRow = {
                lesson_id: v.lessonId,
                version: v.version,
                category: v.category,
                lesson_group: v.group,
                topic: v.topic,
                topic_title: topicTitles.get(v.topic) ?? v.topic,
                difficulty: difficultyOf(v.difficulty),
                minutes_read: v.minutesRead,
                implementation: v.implementation,
                title: v.titles[filter.locale] ?? "",
                description: v.descriptions[filter.locale] ?? "",
            }
            return toCatalogItem(row)
        })
    }

    /**
     * The public projection of the live version of a lesson: the overview and the free phase for any learner, the locked
     * placeholders for the rest unless the learner holds Premium. A lesson that is not live is not found.
     */
    async find(params: LessonLookupParams): Promise<LessonView> {
        const row = await this.publishedVersionRow(params.id)
        if (row === null) throw new LessonError({ code: LessonErrorCode.NotFound })
        const isPremium = (await this.entitlements?.hasActiveEntitlement(params.learnerId)) ?? false
        return toLessonView(
            row,
            params.locale,
            isPremium,
            openLessonEssentialPartsOf(DEFAULT_LESSON_ESSENTIAL_FREE_PARTS, isPremium),
        )
    }

    /**
     * The projection of the live version of a lesson as a reader with or without Premium would see it, for a reader that is not a
     * learner (the semantic index): the same allowlist and the same part gating as `find`, only the entitlement is given.
     */
    async read(params: LessonReadParams): Promise<LessonView> {
        const row = await this.publishedVersionRow(params.id)
        if (row === null) throw new LessonError({ code: LessonErrorCode.NotFound })
        return toLessonView(
            row,
            params.locale,
            params.isPremium,
            openLessonEssentialPartsOf(DEFAULT_LESSON_ESSENTIAL_FREE_PARTS, params.isPremium),
        )
    }

    /**
     * The answer key of the opener questions the caller names, released after the learner submitted them (the same release the
     * submit makes): the right choice and the explanation of every choice. A question the caller does not name, and every
     * question of a lesson without an opener, has no entry. The caller names only the activities the learner answered.
     */
    async openerAnswers(params: LessonOpenerAnswersParams): Promise<ReadonlyArray<LessonOpenerAnswerView>> {
        const entity = await this.entityManager.findOne(LessonVersionEntity, {
            where: { lessonId: params.id, status: "published" },
        })
        const opener = entity?.content.locales[params.locale].essential?.opener ?? []
        return opener.flatMap((question) =>
            params.activityIds.includes(openerActivityId(question.id))
                ? [
                      {
                          questionId: question.id,
                          activityId: openerActivityId(question.id),
                          correctChoiceId: choiceOptionId(question.correctIndex),
                          explanation: question.explanation,
                          choices: question.choices.map((label, index) => ({
                              id: choiceOptionId(index),
                              label,
                              isCorrect: index === question.correctIndex,
                              explanation: question.choiceExplanations?.[index] ?? "",
                          })),
                      },
                  ]
                : [],
        )
    }

    /**
     * The topic page: the topic, its group and its path of lessons in the teacher's order, with the published lessons linked.
     * A topic is listed only once one of its lessons is published; before that, and for an unknown slug, it is not found.
     */
    async topic(params: LessonTopicParams): Promise<LessonTopicView> {
        const topicEntity = await this.entityManager.findOne(LessonTopicEntity, { where: { topic: params.topic } })
        const lessonEntities = await this.entityManager.find(LessonVersionEntity, {
            where: { topic: params.topic, status: "published" },
            order: { sortIndex: "ASC", lessonId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        const first = lessonEntities[0]
        if (topicEntity === null || first === undefined) throw new LessonError({ code: LessonErrorCode.TopicNotFound })
        const lessons: Array<TopicLessonRow> = lessonEntities.map((entity) => ({
            lesson_id: entity.lessonId,
            lesson_group: entity.group,
            source_key: entity.sourceKey,
            title: entity.titles[params.locale] ?? "",
        }))
        const related = await this.relatedTopicsOf(topicEntity.related)
        return toTopicView(toTopicRow(topicEntity), lessons, first.group, params.locale, related)
    }

    /**
     * A ZIP of one language workspace of the live version of a lesson: its files at their lesson-relative paths and a README with
     * the test commands. Premium like `LessonView.workspaces`: without it the learner is refused. A lesson that is not live, or
     * has no workspace in that language, is not found.
     */
    async workspaceArchive(params: LessonArchiveParams): Promise<LessonArchiveView> {
        const row = await this.publishedVersionRow(params.id)
        if (row === null) throw new LessonError({ code: LessonErrorCode.NotFound })
        if (!((await this.entitlements?.hasActiveEntitlement(params.learnerId)) ?? false))
            throw new LessonError({ code: LessonErrorCode.PremiumRequired })
        const variant = workspaceVariantOf(row, params.language)
        if (variant === null) throw new LessonError({ code: LessonErrorCode.NotFound })
        const fileName = `${row.lesson_id}-${variant.language}.zip`
        return {
            fileName,
            disposition: `attachment; filename="${fileName}"`,
            content: zipOf(workspaceEntriesOf(variant)),
        }
    }

    private async publishedVersionRow(lessonId: string): Promise<VersionRow | null> {
        const entity = await this.entityManager.findOne(LessonVersionEntity, {
            where: { lessonId, status: "published" },
        })
        if (entity === null) return null
        const topic = await this.entityManager.findOne(LessonTopicEntity, { where: { topic: entity.topic } })
        return toVersionRow(entity, topic?.title ?? entity.topic)
    }

    private async relatedTopicsOf(slugs: ReadonlyArray<string> | null): Promise<Array<RelatedTopicRow>> {
        if (slugs === null || slugs.length === 0) return []
        const relatedTopics = await this.entityManager.find(LessonTopicEntity, {
            where: { topic: In([...slugs]) },
            take: LIST_ROWS_MAX,
        })
        if (relatedTopics.length === 0) return []
        const published = await this.entityManager.find(LessonVersionEntity, {
            where: { topic: In(relatedTopics.map((t) => t.topic)), status: "published" },
            select: ["topic"],
            take: LIST_ROWS_MAX,
        })
        const listedSet = new Set(published.map((v) => v.topic))
        return relatedTopics.map((t) => ({
            topic: t.topic,
            title: t.title,
            listed: listedSet.has(t.topic),
        }))
    }
}
