import { CommandRunner, SubCommand } from "nest-commander"
import { LessonCatalogAnnouncementService } from "@modules/domain/lesson"

@SubCommand({
    name: "announce-catalog",
    description:
        "Announce every live lesson again, so the career database holds the outcomes and rubric of lessons imported before it listened",
})
/**
 * `cli lessons announce-catalog`: writes one `learning.lesson-catalog-updated` per live lesson into the core outbox. It may run any
 * number of times: the consumer keeps one row per lesson.
 */
export class AnnounceLessonCatalogCli extends CommandRunner {
    constructor(private readonly announcements: LessonCatalogAnnouncementService) {
        super()
    }

    /** Announces the live lessons. */
    async run(): Promise<void> {
        await this.announcements.announceAll()
    }
}
