import { FREE_LAB, persistFreeLab } from "../../fixtures/builders/career-lab.builder"
import { learnersOf } from "../../fixtures/builders/learner.builder"
import { identityDoors } from "../../world/identity-doors.client"
import { identityModules } from "../../world/identity-world.options"
import { refusalOf, relayLabDoors } from "../../world/relay-lab-doors.client"
import { useTestWorld } from "../../world/use-test-world"

/**
 * The lab of a learner across the real services: the device is paired in career-api, its uploads go to learning-api, and the lab the relay
 * runs is career's own copy of what learning announced.
 */
describe("relay lab across services (integration)", () => {
    const world = useTestWorld({ modules: identityModules, apps: ["identity-api", "learning-api", "career-api"] })
    const doors = () => identityDoors(world)
    const relay = () => relayLabDoors(world)
    const nextLearner = learnersOf("e7")

    beforeEach(() => doors().reset())

    it("admits a paired device to learning-api as its learner, and refuses it from the call after it was revoked", async () => {
        const learner = await doors().signInSession(nextLearner())
        const device = await relay().pair(learner.bearer)

        const { data } = await relay().self(device)
        const admitted = await relay().hintOfNoLesson(device)
        await relay().revoke(learner.bearer, data?.relayDeviceSelf?.deviceId ?? "")
        const refused = await relay().hintOfNoLesson(device)

        expect(data?.relayDeviceSelf?.learnerId).toBe(learner.subject)
        // The credential was accepted: the refusal is the course capability's own, about the lesson.
        expect(refusalOf(admitted)).toMatch(/^COURSE_/u)
        expect(refusalOf(refused)).toBe("CAREER_API_DEVICE_REFUSED")
    })

    it("refuses a session token on the device door and a device token on a learner door", async () => {
        const learner = await doors().signInSession(nextLearner())
        const device = await relay().pair(learner.bearer)

        const session = await relay().self(learner.bearer)
        const lab = await relay().lab(device, FREE_LAB.courseId, FREE_LAB.lessonId)

        expect(refusalOf(session)).toBe("RELAY_DEVICE_REVOKED")
        expect(refusalOf(lab)).toBe("IDENTITY_UNAUTHENTICATED")
    })

    it("opens a free lab from career's own copy", async () => {
        const learner = await doors().signInSession(nextLearner())
        await persistFreeLab(world.db.primary)

        const answer = await relay().lab(learner.bearer, FREE_LAB.courseId, FREE_LAB.lessonId)

        expect(refusalOf(answer)).toBeUndefined()
        expect(answer.data?.courseLab).toEqual({ lessonId: FREE_LAB.lessonId, tests: [{ id: "h1" }] })
    })
})
