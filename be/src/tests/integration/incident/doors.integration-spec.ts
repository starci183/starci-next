import { learnersOf } from "../../fixtures/builders/learner.builder"
import { persistDemoLesson, persistDemoTopic } from "../../fixtures/builders/lesson.builder"
import { attemptDoors, type AttemptDoors } from "../../world/attempt-doors.client"
import { identityDoors } from "../../world/identity-doors.client"
import { identityModules } from "../../world/identity-world.options"
import { useTestWorld } from "../../world/use-test-world"

interface IncidentBody {
    readonly lessonId: string
    readonly title: string
    readonly topicId: string
    readonly incidentAvailable: boolean
    readonly status: string
}

interface IncidentsBody {
    readonly incidents: ReadonlyArray<IncidentBody>
}

const INCIDENTS_QUERY = `query Incidents($input: IncidentsInput!) {
  incidents(input: $input) { lessonId title topicId topicTitle group difficulty minutes incidentAvailable status }
}`

const askOf =
    (ask: AttemptDoors["ask"]) =>
    async <T>(variables: object, bearer?: string) => ({ body: await ask<T>(INCIDENTS_QUERY, variables, bearer) })

/**
 * Incident list door (integration): the `incidents` query of the real learning-api app behind the real session guard. No incident is
 * authored yet, so every live lesson is listed as coming soon.
 */
describe("incident list door (integration)", () => {
    const world = useTestWorld({ modules: identityModules, apps: ["identity-api", "learning-api"] })
    const doors = () => identityDoors(world)
    const { ask } = attemptDoors(world)
    const nextLearner = learnersOf("c2")

    beforeEach(async () => {
        await doors().reset()
        await persistDemoLesson(world.db.primary)
        await persistDemoTopic(world.db.primary)
    })

    it("refuses a caller with no session", async () => {
        const answer = await askOf(ask)({ input: { locale: "vi" } })

        expect(answer.body.data ?? null).toBeNull()
        expect(answer.body.errors?.[0]?.extensions).toMatchObject({
            code: "IDENTITY_UNAUTHENTICATED",
            kind: "unauthenticated",
        })
    })

    it("lists a live lesson as a coming-soon incident in the asked locale", async () => {
        const bearer = await doors().signIn(nextLearner())

        const answer = await askOf(ask)<IncidentsBody>({ input: { locale: "en" } }, bearer)

        expect(answer.body.errors).toBeUndefined()
        expect(answer.body.data?.incidents.find((row) => row.lessonId === "demo-lesson")).toMatchObject({
            title: "en: Demo lesson",
            topicId: "demo-topic",
            incidentAvailable: false,
            status: "coming-soon",
        })
        expect(answer.body.data?.incidents.every((row) => !row.incidentAvailable)).toBe(true)
    })

    it("narrows the list to a topic", async () => {
        const bearer = await doors().signIn(nextLearner())

        const inTopic = await askOf(ask)<IncidentsBody>({ input: { locale: "vi", topic: "demo-topic" } }, bearer)
        const elsewhere = await askOf(ask)<IncidentsBody>({ input: { locale: "vi", topic: "kubernetes" } }, bearer)

        expect(inTopic.body.data?.incidents.map((row) => row.lessonId)).toContain("demo-lesson")
        expect(elsewhere.body.data?.incidents.map((row) => row.lessonId)).not.toContain("demo-lesson")
    })
})
