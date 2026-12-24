import type { InlineStatusState } from "@starci/grammar/common"
import { outcomeOf } from "@/modules/practice-view"
import type { PracticeOutcome } from "@/modules/types"

type VerdictWord = "queued" | "running" | "accepted" | "wrongAnswer" | "timeLimit" | "compileError" | "runtimeError" | "internalError"

/** The message key and the run state of one judged outcome. */
interface PracticeVerdict {
    readonly word: VerdictWord
    readonly state: InlineStatusState
}

const VERDICTS: Readonly<Record<PracticeOutcome, PracticeVerdict>> = {
    QUEUED: { word: "queued", state: "pending" },
    RUNNING: { word: "running", state: "running" },
    ACCEPTED: { word: "accepted", state: "done" },
    WRONG_ANSWER: { word: "wrongAnswer", state: "error" },
    TIME_LIMIT_EXCEEDED: { word: "timeLimit", state: "error" },
    COMPILE_ERROR: { word: "compileError", state: "error" },
    RUNTIME_ERROR: { word: "runtimeError", state: "error" },
    INTERNAL_ERROR: { word: "internalError", state: "error" },
}

/** What a past submission says: its own outcome, never "wrong answer" for one still waiting or one that did not compile. */
export const verdictOf = (raw: string): PracticeVerdict => VERDICTS[outcomeOf(raw)]
