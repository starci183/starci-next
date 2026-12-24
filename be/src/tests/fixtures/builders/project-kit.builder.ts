import { createHash } from "node:crypto"
import type { EntityManager } from "typeorm"
import { projectEntities } from "@modules/domain/project"
import { careerEntitlementsEntities } from "@modules/projections/career-entitlements"
import { FIXTURE_CHECK_FILES } from "./check-set.builder"
import { entityOf, SECRET } from "./lesson.builder"

const ProjectCheckDocumentEntity = entityOf(projectEntities, "ProjectCheckDocumentEntity")
const CareerEntitlementsProjectionEntity = entityOf(careerEntitlementsEntities, "CareerEntitlementsProjectionEntity")

/** When the world's documents were imported and its Premium written: a fixed instant, so a spec reads the same rows each run. */
const WORLD_IMPORTED_AT = new Date("2026-01-01T00:00:00.000Z")

/** The Premium end the world gives: far enough that no spec outlives it. */
const WORLD_PREMIUM_UNTIL = new Date("2099-01-01T00:00:00.000Z")

/** The commerce event the world's Premium row names as its writer. */
const WORLD_PREMIUM_EVENT_ID = "00000000-0000-4000-8000-00000000c0de"

/** One file of a kit as the content standard records it. */
export interface KitFileRecord {
    readonly path: string
    readonly text: string
    readonly sha256: string
}

const kitFileOf = (path: string, text: string): KitFileRecord => ({
    path,
    text,
    sha256: createHash("sha256").update(text).digest("hex"),
})

/** The kit of the world, in path order. */
export const WORLD_KIT: ReadonlyArray<KitFileRecord> = [
    kitFileOf("ci/0-typescript.yml", "name: StarCi\n"),
    kitFileOf("starci/project.yaml", 'project: "<project-id>"\n'),
]

/** One stored document of the check set: its set, its key and the record the standard carries. */
interface CheckDocumentRow {
    readonly documentSet: string
    readonly documentKey: string
    readonly body: Record<string, unknown>
    readonly importedAt: Date
}

const documentOf = (documentSet: string, documentKey: string, body: Record<string, unknown>): CheckDocumentRow => ({
    documentSet,
    documentKey,
    body,
    importedAt: WORLD_IMPORTED_AT,
})

/** Stores the check set and the kit as the seed door does; each kit record also holds a field the door must never answer. */
export const persistProjectKit = async (manager: EntityManager): Promise<void> => {
    const documents = [
        documentOf("project-catalog", "catalog", { data: {}, text: FIXTURE_CHECK_FILES.catalog }),
        ...Object.entries(FIXTURE_CHECK_FILES.probes).map(([name, text]) => {
            const id = name.replace(/\.yaml$/u, "")
            return documentOf("project-probes", id, { id, data: {}, text })
        }),
        ...WORLD_KIT.map((file) => documentOf("project-kit", file.path, { ...file, note: SECRET })),
    ]
    await manager
        .createQueryBuilder(ProjectCheckDocumentEntity, "project_check_documents")
        .insert()
        .into(ProjectCheckDocumentEntity)
        .values(documents)
        .orUpdate(["body"], ["document_set", "document_key"])
        .execute()
}

/** Gives a learner Premium as career-api knows it: the row its projection keeps. */
export const persistCareerPremium = async (manager: EntityManager, learnerId: string): Promise<void> => {
    await manager
        .createQueryBuilder(CareerEntitlementsProjectionEntity, "career_entitlement_projections")
        .insert()
        .into(CareerEntitlementsProjectionEntity)
        .values({
            learnerId,
            premiumUntil: WORLD_PREMIUM_UNTIL,
            sourceEventId: WORLD_PREMIUM_EVENT_ID,
            updatedAt: WORLD_IMPORTED_AT,
        })
        .execute()
}
