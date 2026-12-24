import { persistLearningPremium } from "../fixtures/builders/premium-projection.builder"
import type { Learner } from "../fixtures/builders/learner.builder"
import type { AttemptDoors, SignedIn } from "./attempt-doors.client"

/** Signs a new learner in whose Premium learning-api knows: the projection row, which is what learning-api reads. */
export const signInLearningPremium = async (doors: AttemptDoors, learner: Learner): Promise<SignedIn> => {
    const signedIn = await doors.signIn(learner, false)
    await persistLearningPremium(doors.db(), signedIn.subject)
    return signedIn
}
