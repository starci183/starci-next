import { Test } from "@nestjs/testing"
import { fixtureCheckSet } from "@tests/fixtures/builders/check-set.builder"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import {
    conceptViewOf,
    PROJECT_ID,
    summaryViewOf,
    PROJECT_LEARNER,
    PROJECT_NOW,
    projectRowOf,
} from "@tests/fixtures/builders/project.builder"
import { PROBE_TRANSPORT, type ProbeTransport } from "@modules/integrations/probe"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { ProjectConceptEntity } from "./persistence/entities/project-concept.entity"
import { ProjectEntity } from "./persistence/entities/project.entity"
import { ProjectCheckSetService } from "./project-check-set.service"
import { PROJECT_ENTITLEMENT, type ProjectEntitlementPort } from "./project-entitlement.port"
import { ProjectReadService } from "./project-read.service"
import { ProjectService } from "./project.service"
import type { CreateProjectParams } from "./project-params.contracts"

const SUMMARY = summaryViewOf()
const CONCEPT = conceptViewOf()

/** A repository as the project row binds it. */
interface BoundRepository {
    readonly repository: string
    readonly id: string
}

interface ProjectSpecOptions {
    readonly premium?: boolean
    readonly found?: boolean
    readonly changed?: boolean
    readonly publicHost?: boolean
    readonly deployedUrl?: string
    /** The bound repository and the GitHub id its first attested run recorded. */
    readonly bound?: BoundRepository
}

const makeProject = (deployedUrl?: string, bound?: BoundRepository): ProjectEntity => {
    const row = projectRowOf(deployedUrl === undefined ? {} : { deployed_url: deployedUrl })
    return Object.assign(new ProjectEntity(), {
        projectId: row.project_id,
        learnerId: row.learner_id,
        name: row.name,
        kind: row.kind,
        topic: row.topic,
        language: row.language,
        stack: row.stack,
        track: row.track,
        repoUrl: row.repo_url,
        deployedUrl: row.deployed_url,
        ciSecret: row.ci_secret,
        githubRepository: bound?.repository ?? null,
        githubRepositoryId: bound?.id ?? null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    })
}

const build = async (options: ProjectSpecOptions = {}) => {
    const projectEntity = options.found === false ? null : makeProject(options.deployedUrl, options.bound)
    const affected = options.changed === false ? 0 : 1
    const em = mockEntityManager({
        findOne: [
            [ProjectEntity, projectEntity],
            [ProjectConceptEntity, null],
        ],
        save: [
            [ProjectEntity, makeProject(options.deployedUrl)],
            [ProjectConceptEntity, new ProjectConceptEntity()],
        ],
        update: [ProjectEntity, { affected }],
        delete: [ProjectEntity, { affected }],
    })
    const tx = fakeTransaction(em)
    const entitlement = mock<ProjectEntitlementPort>()
    entitlement.getHasActiveEntitlement.mockResolvedValue(options.premium ?? true)
    const reads = mock<ProjectReadService>()
    reads.summary.mockResolvedValue(SUMMARY)
    reads.concept.mockResolvedValue(CONCEPT)
    const probe = mock<ProbeTransport>()
    probe.isPublicHost.mockResolvedValue(options.publicHost ?? true)
    const checkSet = mock<ProjectCheckSetService>()
    checkSet.current.mockResolvedValue(fixtureCheckSet())
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectService,
            { provide: ProjectCheckSetService, useValue: checkSet },
            { provide: CAREER_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(PROJECT_NOW) },
            { provide: PROJECT_ENTITLEMENT, useValue: entitlement },
            { provide: ProjectReadService, useValue: reads },
            { provide: PROBE_TRANSPORT, useValue: probe },
        ],
    }).compile()
    return { service: moduleRef.get(ProjectService), em, tx, reads, entitlement, probe }
}

const CREATE: CreateProjectParams = {
    learnerId: PROJECT_LEARNER,
    name: " Clinic booking ",
    kind: "app",
    topic: "Booking",
    language: "go",
    stack: "Go, PostgreSQL",
    track: null,
    repoUrl: "https://github.com/learner/clinic",
    locale: "en",
}

describe("ProjectService create", () => {
    it("creates the first project and answers it with a CI secret shown once", async () => {
        const { service, em, tx, reads } = await build()

        const created = await service.create(CREATE)

        expect(created.project).toBe(SUMMARY)
        expect(created.ciSecret).toMatch(/^[0-9a-f]{64}$/u)
        expect(em.save).toHaveBeenCalledWith(
            ProjectEntity,
            expect.objectContaining({
                learnerId: PROJECT_LEARNER,
                name: "Clinic booking",
                kind: "app",
                topic: "Booking",
                language: "go",
                stack: "Go, PostgreSQL",
                track: null,
                repoUrl: "https://github.com/learner/clinic",
                githubRepository: "learner/clinic",
                ciSecret: created.ciSecret,
                createdAt: PROJECT_NOW,
            }),
        )
        expect(reads.summary).toHaveBeenCalledWith({ learnerId: PROJECT_LEARNER, projectId: PROJECT_ID, locale: "en" })
        expect(tx.commits).toBe(1)
    })

    it("creates a project with no topic, language or stack, as the form sends it", async () => {
        const { service, em } = await build()

        const created = await service.create({ ...CREATE, topic: "", language: "", stack: "" })

        expect(em.save).toHaveBeenCalledWith(
            ProjectEntity,
            expect.objectContaining({ topic: "", language: "", stack: "", ciSecret: created.ciSecret }),
        )
    })

    it("keeps a track for an agent", async () => {
        const { service, em } = await build()

        const created = await service.create({ ...CREATE, kind: "agent", track: "claude", repoUrl: null })

        expect(em.save).toHaveBeenCalledWith(
            ProjectEntity,
            expect.objectContaining({ kind: "agent", track: "claude", repoUrl: null, ciSecret: created.ciSecret }),
        )
    })
})

describe("ProjectService create refusals", () => {
    it("refuses a learner without Premium before it reads the input or writes", async () => {
        const free = await build({ premium: false })

        await expect(free.service.create(CREATE)).rejects.toMatchObject({ code: "PROJECT_PREMIUM_REQUIRED" })
        await expect(free.service.create({ ...CREATE, name: "" })).rejects.toMatchObject({
            code: "PROJECT_PREMIUM_REQUIRED",
        })
        expect(free.em.save).not.toHaveBeenCalled()
        expect(free.tx.commits).toBe(0)
    })

    it("refuses invalid fields before it writes", async () => {
        const { service, em } = await build()

        await expect(service.create({ ...CREATE, name: " " })).rejects.toMatchObject({ code: "PROJECT_INPUT_INVALID" })
        await expect(service.create({ ...CREATE, track: "claude" })).rejects.toMatchObject({
            code: "PROJECT_INPUT_INVALID",
        })
        await expect(service.create({ ...CREATE, repoUrl: "https://gitlab.com/a/b" })).rejects.toMatchObject({
            code: "PROJECT_INPUT_INVALID",
        })
        expect(em.save).not.toHaveBeenCalled()
    })
})

describe("ProjectService update", () => {
    const UPDATE = {
        learnerId: PROJECT_LEARNER,
        projectId: PROJECT_ID,
        name: null,
        topic: null,
        language: null,
        stack: null,
        repoUrl: null,
        deployedUrl: null,
        locale: "en",
    } as const

    it("keeps every field that is left out", async () => {
        const { service, em, reads } = await build()

        await expect(service.update(UPDATE)).resolves.toBe(SUMMARY)

        expect(em.update).toHaveBeenCalledWith(
            ProjectEntity,
            { projectId: PROJECT_ID, learnerId: PROJECT_LEARNER },
            expect.objectContaining({
                name: "Clinic booking",
                topic: "Booking",
                language: "go",
                stack: "Go, PostgreSQL",
                repoUrl: "https://github.com/hocvien/dat-lich",
                deployedUrl: "https://dat-lich.example.com",
                updatedAt: PROJECT_NOW,
            }),
        )
        expect(reads.summary).toHaveBeenCalledWith(UPDATE)
    })

    it("changes every field named, checking the deployed address is public", async () => {
        const { service, em } = await build()

        await service.update({
            ...UPDATE,
            name: "New",
            topic: "T",
            language: "rust",
            stack: "Rust",
            repoUrl: "https://github.com/a/b",
            deployedUrl: "https://app.example.org/api/",
        })

        expect(em.update).toHaveBeenCalledWith(
            ProjectEntity,
            { projectId: PROJECT_ID, learnerId: PROJECT_LEARNER },
            expect.objectContaining({
                name: "New",
                topic: "T",
                language: "rust",
                stack: "Rust",
                repoUrl: "https://github.com/a/b",
                deployedUrl: "https://app.example.org/api",
                githubRepository: "a/b",
                updatedAt: PROJECT_NOW,
            }),
        )
    })

    it("clears the repository and the deployed address with an empty text, and refuses an internal address", async () => {
        const { service, em } = await build()

        await service.update({ ...UPDATE, repoUrl: "", deployedUrl: " " })
        await expect(service.update({ ...UPDATE, deployedUrl: "http://169.254.169.254" })).rejects.toMatchObject({
            code: "PROJECT_TARGET_REFUSED",
        })

        expect(em.update).toHaveBeenCalledWith(
            ProjectEntity,
            { projectId: PROJECT_ID, learnerId: PROJECT_LEARNER },
            expect.objectContaining({ repoUrl: null, deployedUrl: null }),
        )
    })
})

describe("ProjectService update (repository)", () => {
    const UPDATE = {
        learnerId: PROJECT_LEARNER,
        projectId: PROJECT_ID,
        name: null,
        topic: null,
        language: null,
        stack: null,
        repoUrl: null,
        deployedUrl: null,
        locale: "en",
    } as const

    it("changes an attached repository and binds the project to the new one, however its host is typed", async () => {
        const { service, em } = await build()

        await service.update({ ...UPDATE, repoUrl: "https://GitHub.com/a/other" })

        expect(em.update).toHaveBeenCalledWith(
            ProjectEntity,
            { projectId: PROJECT_ID, learnerId: PROJECT_LEARNER },
            expect.objectContaining({ repoUrl: "https://github.com/a/other", githubRepository: "a/other" }),
        )
    })

    it("refuses an address that is not a GitHub repository and writes nothing", async () => {
        const { service, em } = await build()

        await expect(service.update({ ...UPDATE, repoUrl: "https://gitlab.com/a/b" })).rejects.toMatchObject({
            code: "PROJECT_INPUT_INVALID",
        })
        await expect(service.update({ ...UPDATE, repoUrl: "https://github.com/a" })).rejects.toMatchObject({
            code: "PROJECT_INPUT_INVALID",
        })

        expect(em.update).not.toHaveBeenCalled()
    })
})

describe("ProjectService update (CI binding)", () => {
    const UPDATE = {
        learnerId: PROJECT_LEARNER,
        projectId: PROJECT_ID,
        name: null,
        topic: null,
        language: null,
        stack: null,
        repoUrl: null,
        deployedUrl: null,
        locale: "en",
    } as const

    it("removes the repository with its CI binding and replaces the CI secret in one statement", async () => {
        const { service, em } = await build({ bound: { repository: "learner/old", id: "42" } })
        const newSecret: unknown = expect.stringMatching(/^[0-9a-f]{64}$/u)

        await service.update({ ...UPDATE, repoUrl: "" })

        expect(em.update).toHaveBeenCalledTimes(1)
        expect(em.update).toHaveBeenCalledWith(
            ProjectEntity,
            { projectId: PROJECT_ID, learnerId: PROJECT_LEARNER },
            expect.objectContaining({
                repoUrl: null,
                githubRepository: null,
                githubRepositoryId: null,
                ciSecret: newSecret,
            }),
        )
        expect(em.update).not.toHaveBeenCalledWith(
            ProjectEntity,
            expect.anything(),
            expect.objectContaining({ ciSecret: makeProject().ciSecret }),
        )
    })

    it("keeps the binding and the CI secret when the repository is left out, and forgets the GitHub id when it changes", async () => {
        const { service, em } = await build({ bound: { repository: "learner/old", id: "42" } })

        const anySecret: unknown = expect.anything()

        await service.update({ ...UPDATE, name: "New" })
        await service.update({ ...UPDATE, repoUrl: "https://github.com/learner/new" })

        expect(em.update).toHaveBeenNthCalledWith(
            1,
            ProjectEntity,
            expect.anything(),
            expect.objectContaining({ githubRepository: "learner/old", githubRepositoryId: "42" }),
        )
        expect(em.update).toHaveBeenNthCalledWith(
            2,
            ProjectEntity,
            expect.anything(),
            expect.objectContaining({ githubRepository: "learner/new", githubRepositoryId: null }),
        )
        expect(em.update).not.toHaveBeenCalledWith(
            ProjectEntity,
            expect.anything(),
            expect.objectContaining({ ciSecret: anySecret }),
        )
    })
})

describe("ProjectService update (deployed address)", () => {
    const UPDATE = {
        learnerId: PROJECT_LEARNER,
        projectId: PROJECT_ID,
        name: null,
        topic: null,
        language: null,
        stack: null,
        repoUrl: null,
        deployedUrl: null,
        locale: "en",
    } as const

    it("refuses a deployed address whose host name resolves to a non-public address, and does not resolve an address it already holds", async () => {
        const refused = await build({ publicHost: false })
        const same = await build({ deployedUrl: "https://app.example.org" })

        await expect(
            refused.service.update({ ...UPDATE, deployedUrl: "https://127.0.0.1.nip.io" }),
        ).rejects.toMatchObject({ code: "PROJECT_TARGET_REFUSED" })
        await same.service.update({ ...UPDATE, deployedUrl: "https://app.example.org" })

        expect(refused.probe.isPublicHost).toHaveBeenCalledWith("127.0.0.1.nip.io")
        expect(same.probe.isPublicHost).not.toHaveBeenCalled()
    })

    it("does not find a project that is not the learner's", async () => {
        const { service } = await build({ found: false })

        await expect(service.update(UPDATE)).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" })
    })
})

describe("ProjectService remove and rotateSecret", () => {
    it("deletes a project and answers its id, or does not find it", async () => {
        const present = await build()
        const absent = await build({ changed: false })

        await expect(present.service.remove(PROJECT_LEARNER, PROJECT_ID)).resolves.toEqual({ id: PROJECT_ID })
        await expect(absent.service.remove(PROJECT_LEARNER, PROJECT_ID)).rejects.toMatchObject({
            code: "PROJECT_NOT_FOUND",
        })
    })

    it("replaces the secret and answers the new one once, or does not find the project", async () => {
        const present = await build()
        const absent = await build({ changed: false })
        const lookup = { learnerId: PROJECT_LEARNER, projectId: PROJECT_ID, locale: "en" } as const

        const rotated = await present.service.rotateSecret(lookup)

        expect(rotated.ciSecret).toMatch(/^[0-9a-f]{64}$/u)
        expect(rotated.project).toBe(SUMMARY)
        expect(present.em.update).toHaveBeenCalledWith(
            ProjectEntity,
            { projectId: PROJECT_ID, learnerId: PROJECT_LEARNER },
            { ciSecret: rotated.ciSecret, updatedAt: PROJECT_NOW },
        )
        await expect(absent.service.rotateSecret(lookup)).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" })
    })
})

describe("ProjectService setConcept", () => {
    const SET = {
        learnerId: PROJECT_LEARNER,
        projectId: PROJECT_ID,
        conceptId: "idempotent-retry",
        location: "internal/booking/repo.go#Reserve",
        endpoint: "POST /bookings",
        sampleBody: '{"slot":"09:00"}',
        locale: "en",
    } as const

    it("refuses a pointer change from a learner without Premium, before it looks at the project", async () => {
        const { service, em } = await build({ premium: false })

        await expect(service.setConcept(SET)).rejects.toMatchObject({ code: "PROJECT_PREMIUM_REQUIRED" })
        expect(em.save).not.toHaveBeenCalled()
    })

    it("points the concept at code and an endpoint and answers the concept", async () => {
        const { service, em, reads } = await build()

        await expect(service.setConcept(SET)).resolves.toBe(CONCEPT)

        expect(em.save).toHaveBeenCalledWith(
            ProjectConceptEntity,
            expect.objectContaining({
                projectId: PROJECT_ID,
                conceptId: "idempotent-retry",
                location: "internal/booking/repo.go#Reserve",
                endpoint: "POST /bookings",
                sampleBody: '{"slot":"09:00"}',
                updatedAt: PROJECT_NOW,
            }),
        )
        expect(reads.concept).toHaveBeenCalledWith(SET)
    })

    it("refuses a concept the project does not list, a bad pointer and a project that is not the learner's", async () => {
        const { service } = await build()
        const absent = await build({ found: false })

        await expect(service.setConcept({ ...SET, conceptId: "agent-harness-control-loop" })).rejects.toMatchObject({
            code: "PROJECT_CONCEPT_NOT_FOUND",
        })
        await expect(service.setConcept({ ...SET, location: "../x" })).rejects.toMatchObject({
            code: "PROJECT_LOCATION_INVALID",
        })
        await expect(service.setConcept({ ...SET, endpoint: "x" })).rejects.toMatchObject({
            code: "PROJECT_ENDPOINT_INVALID",
        })
        await expect(service.setConcept({ ...SET, sampleBody: "{" })).rejects.toMatchObject({
            code: "PROJECT_ENDPOINT_INVALID",
        })
        await expect(absent.service.setConcept(SET)).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" })
    })
})
