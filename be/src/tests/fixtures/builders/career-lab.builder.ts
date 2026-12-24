import type { EntityManager } from "typeorm"
import { careerContentEntities } from "@modules/projections/career-content"
import { entityOf } from "./lesson.builder"

const CareerCourseLabProjectionEntity = entityOf(careerContentEntities, "CareerCourseLabProjectionEntity")

/** When every row of a spec was written. */
const WRITTEN_AT = new Date("2026-01-01T00:00:00.000Z")

/** The event a stored lab names as its source. */
const SOURCE_EVENT_ID = "e0000000-0000-4000-8000-000000000003"

/** The free live lab the specs open. */
export const FREE_LAB = {
    courseId: "shop-giay",
    lessonId: "saga-compensation",
    contract: {
        lab: "shop-giay",
        branch: "c0-naive",
        commit: null,
        dir: ".",
        compose: "docker-compose.yml",
        project: "starci-shop-giay-saga-compensation",
        services: ["orders"],
        test: { command: "npm test", scenario: "npm test -- --case {id}", report: "reports/junit.xml", timeoutMs: 900000 },
        files: ["src/checkout.ts"],
        chaos: [],
        tests: [{ id: "h1", name: { vi: "checkout", en: "checkout" } }],
        grading: null,
    },
} as const

/** Stores the free lab as career-api knows it: the row the career worker writes from learning's announcement. */
export const persistFreeLab = async (manager: EntityManager | undefined): Promise<void> => {
    await manager
        ?.createQueryBuilder(CareerCourseLabProjectionEntity, "labs")
        .insert()
        .into(CareerCourseLabProjectionEntity)
        .values({ ...FREE_LAB, revision: 1, isFree: true, sourceEventId: SOURCE_EVENT_ID, updatedAt: WRITTEN_AT })
        .execute()
}
