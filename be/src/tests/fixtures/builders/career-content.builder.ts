const NOW = new Date("2026-12-20T10:00:00.000Z")

/** The event id every career content row of the fixtures was written by. */
export const CAREER_CONTENT_EVENT_ID: string = "22222222-2222-4222-8222-222222222222"

/** A stored build record of the shape the relay reads. */
export const CAREER_HARNESS_BUILD: Readonly<Record<string, unknown>> = {
    id: "shop",
    runtime: { dir: ".", install: "npm ci", e2e: "npm run e2e", report: "r.xml" },
    keys: [],
    stages: [],
}

/** An Essentials definition with every list the relay runs. */
export const CAREER_LESSON_ESSENTIAL: Readonly<Record<string, unknown>> = {
    opener: [],
    invariants: [],
    scenarios: [],
    challenges: [],
}

/** The claim check of one content-addressed object, as a row stores it. */
export interface CareerContentRefFields {
    readonly key: string
    readonly sha256: string
    readonly size: number
}

/** The columns of one `career.career_harness_packs` row. */
export interface CareerHarnessPackFields {
    readonly kind: string
    readonly contentKey: string
    readonly version: string
    readonly packKey: string
    readonly packSha256: string
    readonly packSize: number
    readonly build: Readonly<Record<string, unknown>> | null
    readonly sourceEventId: string
    readonly updatedAt: Date
}

/** The columns of one `career.career_lesson_runnables` row. */
export interface CareerLessonRunnableFields {
    readonly lessonId: string
    readonly version: string
    readonly essential: Readonly<Record<string, unknown>> | null
    readonly sourceKey: string | null
    readonly sourceSha256: string | null
    readonly sourceSize: number | null
    readonly bugsKey: string | null
    readonly bugsSha256: string | null
    readonly bugsSize: number | null
    readonly sourceEventId: string
    readonly updatedAt: Date
}

/** The stored columns of one harness pack (version `c0ffee`) naming the tarball `pack`, of a kind and key, with a build record or none. */
export const careerHarnessPackFields = (
    pack: CareerContentRefFields,
    kind = "build",
    contentKey = "shop",
    build: Readonly<Record<string, unknown>> | null = CAREER_HARNESS_BUILD,
): CareerHarnessPackFields => ({
    kind,
    contentKey,
    version: "c0ffee",
    packKey: pack.key,
    packSha256: pack.sha256,
    packSize: pack.size,
    build,
    sourceEventId: CAREER_CONTENT_EVENT_ID,
    updatedAt: NOW,
})

/** The stored columns of the runnable lesson `outbox` (version `c0ffee`) naming the source tarball `source` and no bug pack. */
export const careerLessonRunnableFields = (
    source: CareerContentRefFields | null,
    essential: Readonly<Record<string, unknown>> | null = CAREER_LESSON_ESSENTIAL,
): CareerLessonRunnableFields => ({
    lessonId: "outbox",
    version: "c0ffee",
    essential,
    sourceKey: source?.key ?? null,
    sourceSha256: source?.sha256 ?? null,
    sourceSize: source?.size ?? null,
    bugsKey: null,
    bugsSha256: null,
    bugsSize: null,
    sourceEventId: CAREER_CONTENT_EVENT_ID,
    updatedAt: NOW,
})
