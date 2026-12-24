import { CommandRunner, SubCommand } from "nest-commander"
import { AttemptProofAnnouncementService } from "@modules/domain/attempt"

@SubCommand({
    name: "announce-progress",
    description: "Announce every proved outcome again, so the career database holds the proofs made before it listened",
})
/**
 * `cli lessons announce-progress`: writes one `learning.lesson-progress-changed` per learner and lesson with a proof into the core
 * outbox. It may run any number of times: the consumer keeps the highest level of an outcome.
 */
export class AnnounceLessonProgressCli extends CommandRunner {
    constructor(private readonly announcements: AttemptProofAnnouncementService) {
        super()
    }

    /** Announces the proved outcomes. */
    async run(): Promise<void> {
        await this.announcements.announceAll()
    }
}
