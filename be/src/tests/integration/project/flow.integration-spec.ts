import { createHmac } from "node:crypto"
import { fakeIds } from "@starci/jest-preset"
import { relayResultOf } from "../../fixtures/builders/project.builder"
import { persistPremium } from "../../fixtures/builders/commerce-ledger.builder"
import { readServerNowMs } from "../../world/persistence.sql"
import {
    projectModules,
    type ProjectWorld,
    soundAppOf,
    useProjectWorld,
    worldOidcTokenOf,
} from "../../world/project-world.options"
import { storedStreakActionsOf } from "../../world/streak-world.options"
import { useTestWorld } from "../../world/use-test-world"

/** A delivery as the Action sends it: the raw bytes, the timestamp, the signature over both and the run's OIDC token. */
interface SignedDelivery {
    readonly rawBody: Buffer
    readonly timestamp: string
    readonly signature: string
    readonly oidcToken: string
}

const signed = (secret: string, body: unknown, timestamp: string): SignedDelivery => {
    const rawBody = Buffer.from(JSON.stringify(body))
    const signature = `sha256=${createHmac("sha256", secret).update(timestamp).update(".").update(rawBody).digest("hex")}`
    return { rawBody, timestamp, signature, oidcToken: worldOidcTokenOf("learner/clinic", "abc1234", "gh-100-1") }
}

/** The door's two calls: the proof, then the record of the proved run. */
const deliver = async (w: ProjectWorld, project: string, delivery: SignedDelivery) => {
    await w.proof().prove({ project, ...delivery, body: delivery.rawBody })
    return w.ci().recordRun({ project, ...delivery })
}

/** The project a step works on, and the locale of its answer. */
interface ProjectLookup {
    readonly learnerId: string
    readonly projectId: string
    readonly locale: "en"
}

/** An update that names no field but the one a step adds. */
const NO_CHANGE = { name: null, topic: null, language: null, stack: null, repoUrl: null, deployedUrl: null }

const CREATE = {
    name: "Clinic booking",
    kind: "app" as const,
    topic: "Booking",
    language: "go",
    stack: "Go, PostgreSQL",
    track: null,
    repoUrl: "https://github.com/learner/clinic",
    locale: "en" as const,
}

const RUN = {
    runId: "gh-100-1",
    commit: "abc1234",
    passed: true,
    results: [
        {
            concept: "request-response-lifecycle",
            slot: "test",
            ref: "[request-response-lifecycle] rejects bad input",
            passed: true,
        },
        { concept: "health-probe-semantics", slot: "e2e", ref: "starci/e2e/health.md", passed: true },
        { concept: "error-contract", slot: "test", ref: "[error-contract] one error shape", passed: true },
        { concept: "unit-testing-behavior", slot: "test", ref: "[unit-testing-behavior] guard rejects", passed: true },
    ],
}

/** Deploys the project to an app that does what the milestone asks and lets StarCi probe it: the only source of a probe result. */
const probeDeployment = async (w: ProjectWorld, lookup: ProjectLookup) => {
    await w.projects().update({ ...lookup, ...NO_CHANGE, deployedUrl: "https://clinic.example.com" })
    const aim = { ...lookup, location: null, endpoint: "POST /bookings", sampleBody: null }
    await w.projects().setConcept({ ...aim, conceptId: "request-response-lifecycle" })
    await w.projects().setConcept({ ...aim, conceptId: "error-contract" })
    w.probes().answer = soundAppOf()
    return w.probeRuns().run(lookup.learnerId, lookup.projectId)
}

/** Asks the AI teacher to read the code of the one concept that needs it. */
const readCode = (w: ProjectWorld, lookup: ProjectLookup) =>
    w.codeReads().read({
        ...lookup,
        conceptId: "unit-testing-behavior",
        location: "src/guard.spec.ts#guard",
        excerpt: "it('rejects', () => expect(guard(bad)).toBe(false))",
        explanation: "The guard test fails when the guard accepts. It checks the behaviour, not the call.",
    })

/** Where each concept of the first milestone stands, in its order. */
const milestoneStatesOf = async (w: ProjectWorld, lookup: ProjectLookup): Promise<ReadonlyArray<string>> => {
    const milestone = await w.reads().milestone({ ...lookup, milestoneId: "bf-http-foundation" })
    return milestone.concepts.map((concept) => concept.state)
}

/** Texts in one order, for a list whose order means nothing. */
const inOrder = (texts: ReadonlyArray<string>): ReadonlyArray<string> => [...texts].sort((a, b) => a.localeCompare(b))

/** The database clock as the signed timestamp, so a delivery is fresh whatever the host clock says. */
const serverNowOf = async (w: ProjectWorld): Promise<string> => String(await readServerNowMs(w.db()))

/**
 * The projects flow (integration): a learner creates a project, the machine reports practice over the relay, a GitHub-attested CI run,
 * StarCi's own probes and the AI teacher's read prove the first milestone, and proof reaches the experience engine, the notification
 * inbox and the streak once, over the real database and outbox.
 */
describe("projects flow (integration)", () => {
    const world = useTestWorld({ modules: projectModules })
    const w = useProjectWorld(world)
    const ids = fakeIds()

    it("moves a milestone from practice to proof and hands proof to the rest of the app once", async () => {
        const now = await serverNowOf(w)
        const learnerId = ids.next()
        await persistPremium(w.db(), learnerId)
        const { project, ciSecret } = await w.projects().create({ learnerId, ...CREATE })
        await w.repositories().set({ learnerId, projectId: project.id, repository: "learner/clinic" })
        const lookup = { learnerId, projectId: project.id, locale: "en" } as const
        w.relay().push(
            relayResultOf({ conceptId: "request-response-lifecycle", ref: "[request-response-lifecycle] a" }),
        )

        const practising = await w.practice().sync(lookup)
        const first = await deliver(w, project.id, signed(ciSecret, RUN, now))
        const afterCi = await milestoneStatesOf(w, lookup)
        const probed = await probeDeployment(w, lookup)
        const afterProbes = await milestoneStatesOf(w, lookup)
        await readCode(w, lookup)
        const done = await w.reads().get(lookup)
        const replay = await deliver(w, project.id, signed(ciSecret, RUN, now))
        await w.passOn()
        const items = await w.experiences().mine({ learnerId, state: null })
        const inbox = await w.notifications().page(learnerId, {})
        const actions = await storedStreakActionsOf(w.db(), learnerId)
        const proved = await w.reads().provedConcepts(learnerId)

        expect(practising).toMatchObject({ practisingConceptCount: 1, provedConceptCount: 0 })
        expect(first).toEqual({ duplicate: false, added: 4 })
        expect(afterCi).toEqual(["practising", "practising", "practising", "practising"])
        expect(probed.passed).toBe(true)
        expect(afterProbes).toEqual(["proved", "proved", "proved", "practising"])
        expect(done.milestones[0]).toMatchObject({ id: "bf-http-foundation", state: "done", provedCount: 4 })
        expect(done.lastCiRun).toMatchObject({ runId: "gh-100-1", commit: "abc1234", passed: true })
        expect(replay).toBeUndefined()
        expect(inOrder(proved.map((item) => item.conceptId))).toEqual(inOrder(TAUGHT_PROVED))
        expect(items.items.map((item) => item.itemType)).toContain("projects.milestone")
        expect(items.items.find((item) => item.subject === `bf-http-foundation@${project.id}`)).toMatchObject({
            state: "ai-graded",
            projectId: project.id,
        })
        expect(inOrder(inbox.items.map((item) => item.kind))).toEqual(["project.deployed", "project.milestone-proved"])
        expect(actions.every((action) => action.shard === "projects" && action.kind === "project-run")).toBe(true)
        expect(inOrder(actions.map((action) => action.action_id.split(":", 1).join("")))).toEqual(["ci", "probe", "relay"])
    })

    it("refuses a delivery signed with another secret, and any project without Premium", async () => {
        const now = await serverNowOf(w)
        const learnerId = ids.next()
        await persistPremium(w.db(), learnerId)
        const { project } = await w.projects().create({ learnerId, ...CREATE })

        await expect(deliver(w, project.id, signed("b".repeat(64), RUN, now))).rejects.toMatchObject({
            code: "PROJECT_CI_SIGNATURE_INVALID",
        })
        await expect(w.projects().create({ learnerId: ids.next(), ...CREATE })).rejects.toMatchObject({
            code: "PROJECT_PREMIUM_REQUIRED",
        })
    })

    it("keeps a project, its evidence and its secret to its owner", async () => {
        const owner = ids.next()
        await persistPremium(w.db(), owner)
        const other = ids.next()
        const { project } = await w.projects().create({ learnerId: owner, ...CREATE })

        await expect(w.reads().get({ learnerId: other, projectId: project.id, locale: "en" })).rejects.toMatchObject({
            code: "PROJECT_NOT_FOUND",
        })
        await expect(w.projects().remove(other, project.id)).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" })
        expect(await w.reads().list({ learnerId: other, locale: "en" })).toEqual([])
        await expect(w.projects().remove(owner, project.id)).resolves.toEqual({ id: project.id })
    })
})

/** The proved concepts a live lesson teaches: only those are claimed for the rest of the app, though the milestone counts all four. */
const TAUGHT_PROVED: ReadonlyArray<string> = [
    "request-response-lifecycle",
    "health-probe-semantics",
    "unit-testing-behavior",
]
