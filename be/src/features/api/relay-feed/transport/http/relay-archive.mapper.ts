import {
    toHarnessPackStreamOptions,
    toLabArchiveStreamOptions,
    toLessonArchiveStreamOptions,
    type RelayArchiveStreamOptions,
    type RelayHarnessPackSuffix,
    type RelayLabCut,
    type RelayLessonArchiveSuffix,
} from "@modules/domain/relay"

/** Builds StreamableFile options for a course lab archive download. */
export const toCourseLabArchiveOptions = (
    content: Buffer,
    lessonId: string,
    cut: RelayLabCut,
): RelayArchiveStreamOptions => toLabArchiveStreamOptions(content, lessonId, cut)

/** Builds StreamableFile options for a harness pack archive download. */
export const toHarnessPackOptions = (
    content: Uint8Array,
    key: string,
    suffix: RelayHarnessPackSuffix,
): RelayArchiveStreamOptions => toHarnessPackStreamOptions(content, key, suffix)

/** Builds StreamableFile options for a lesson archive download. */
export const toLessonArchiveOptions = (
    content: Buffer,
    lessonId: string,
    suffix: RelayLessonArchiveSuffix,
): RelayArchiveStreamOptions => toLessonArchiveStreamOptions(content, lessonId, suffix)
