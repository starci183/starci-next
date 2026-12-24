import { isRecord } from "@modules/platform/primitives"
import type {
    CareerProjectsView,
    CareerProjectView,
    CareerProvedConceptView,
    CareerVerifiedItemView,
} from "./career-reads.port"
import { CareerReadsError, CareerReadsErrorCode } from "./errors/career-reads.error"

/** The refusal of an answer that is not what was asked. */
const unreadable = (): CareerReadsError => new CareerReadsError({ code: CareerReadsErrorCode.Unavailable })

const recordOf = (value: unknown): Record<string, unknown> => {
    if (!isRecord(value)) throw unreadable()
    return value
}

const listOf = (value: unknown): ReadonlyArray<unknown> => {
    if (!Array.isArray(value)) throw unreadable()
    return value
}

const textOf = (value: unknown): string => {
    if (typeof value !== "string") throw unreadable()
    return value
}

const countOf = (value: unknown): number => {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) throw unreadable()
    return value
}

/** The data of a GraphQL answer; an answer that carries errors is refused whole, never read as a part. */
export const dataOf = (body: unknown): Record<string, unknown> => {
    const answer = recordOf(body)
    if (answer["errors"] !== undefined) throw unreadable()
    return recordOf(answer["data"])
}

const projectOf = (value: unknown): CareerProjectView => {
    const project = recordOf(value)
    return {
        id: textOf(project["id"]),
        name: textOf(project["name"]),
        provedConceptCount: countOf(project["provedConceptCount"]),
        practisingConceptCount: countOf(project["practisingConceptCount"]),
        conceptCount: countOf(project["conceptCount"]),
        doneMilestoneCount: countOf(project["doneMilestoneCount"]),
        milestoneCount: countOf(project["milestoneCount"]),
    }
}

const provedOf = (value: unknown): CareerProvedConceptView => {
    const proved = recordOf(value)
    return {
        projectId: textOf(proved["projectId"]),
        conceptId: textOf(proved["conceptId"]),
        provedAt: textOf(proved["provedAt"]),
    }
}

/** The projects and the proved concepts of an answer, or a refusal. */
export const projectsIn = (data: Record<string, unknown>): CareerProjectsView => ({
    projects: listOf(data["projects"]).map((project) => projectOf(project)),
    proved: listOf(data["provedProjectConcepts"]).map((proved) => provedOf(proved)),
})

/** The verified items of an answer worded in a locale, or a refusal; an item without a signature is not verified and is left out. */
export const verifiedItemsIn = (
    data: Record<string, unknown>,
    locale: "vi" | "en",
): ReadonlyArray<CareerVerifiedItemView> =>
    listOf(recordOf(data["myExperience"])["items"]).flatMap((value): Array<CareerVerifiedItemView> => {
        const item = recordOf(value)
        if (item["signature"] === null) return []
        const line = item["line"] ?? item["draftLine"]
        return [
            {
                itemId: textOf(item["itemId"]),
                title: textOf(isRecord(line) ? line[locale] : item["subject"]),
                signedAt: textOf(recordOf(item["signature"])["signedAt"]),
            },
        ]
    })
