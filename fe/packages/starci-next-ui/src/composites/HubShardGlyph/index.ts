import type { IconSource } from "@starci/grammar/common"
import { AgentsGlyph, EssentialsGlyph, IncidentsGlyph, PracticeGlyph, ProjectsGlyph, ReviewGlyph } from "../../leaves/Icon"

/** The icon of each learning part of the hub, by its key (`essentials`, `review`, `practice`, `projects`, `harness`, `incidents`). */
const SHARD_GLYPHS: Readonly<Record<string, IconSource>> = {
    essentials: EssentialsGlyph,
    review: ReviewGlyph,
    practice: PracticeGlyph,
    projects: ProjectsGlyph,
    harness: AgentsGlyph,
    incidents: IncidentsGlyph,
}

/**
 * The icon of a learning part, by its key: the one map every hub composite (next, today, the parts) reads, so a part wears the same
 * mark wherever the hub names it. A part with no icon yet (a new one) falls back to the lesson icon.
 */
export const hubShardGlyph = (shard: string): IconSource => SHARD_GLYPHS[shard] ?? EssentialsGlyph
