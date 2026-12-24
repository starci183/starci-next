import type { EntityManager } from "typeorm"
import { sql } from "@modules/platform/database"

/** What waits to be sent of what a learner's items became: signed before the event existed means that nothing waits. */
const FORGET_CAREER_NEWS: ReturnType<typeof sql> = sql`DELETE FROM career.message_outbox`

/** Forgets what the career database still has to send. */
export const forgetCareerNews = async (manager: EntityManager | undefined): Promise<void> => {
    await manager?.query(FORGET_CAREER_NEWS)
}
