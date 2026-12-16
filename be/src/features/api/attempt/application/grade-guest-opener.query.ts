import { Query } from "@nestjs/cqrs"
import type { AttemptResult, GuestChoiceAnswer } from "@modules/domain/attempt"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Asks for the grade of one free choice a guest answered; nothing is stored. */
export class GradeGuestOpenerQuery extends Query<AttemptResult> {
    constructor(readonly params: PublicExecuteParams<GuestChoiceAnswer>) {
        super()
    }
}
