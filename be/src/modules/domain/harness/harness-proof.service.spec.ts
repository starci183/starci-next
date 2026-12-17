import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { HarnessErrorCode } from "./errors/harness.error"
import type { StoredBuild } from "./harness-progress.policy"
import { HarnessProofService } from "./harness-proof.service"
import { HarnessReadService } from "./harness-read.service"
import { HARNESS_OPTIONS } from "./harness.decorators"
import { HarnessBuildBindingEntity } from "./persistence/entities/harness-build-binding.entity"

const NOW = new Date("2026-11-17T03:00:00.000Z")
const LEARNER = "20000000-0000-4000-8000-000000000002"
const BINDING = "30000000-0000-4000-8000-000000000003"

const BUILD: StoredBuild = {
    id: "agent-cli",
    order: 1,
    title: { vi: "Agent dong lenh", en: "Agent CLI" },
    summary: { vi: "", en: "" },
    keys: [],
    runtime: { dir: "source", install: "npm ci", e2e: "npm run e2e", report: "r.xml" },
    stages: [
        { id: "s1", order: 1, title: { vi: "Mot", en: "One" }, summary: { vi: "", en: "" }, e2e: ["a"], steps: [] },
    ],
    packPaths: [],
}

const makeBinding = (repository = "learner/agent"): HarnessBuildBindingEntity =>
    Object.assign(new HarnessBuildBindingEntity(), {
        id: "10000000-0000-4000-8000-000000000001",
        buildId: "agent-cli",
        learnerId: LEARNER,
        bindingId: BINDING,
        repository,
        repositoryId: null,
        boundAt: NOW,
    })

const build = async (ciOidcAudience?: string, savedRepo = "learner/agent") => {
    const em = mockEntityManager({
        findOne: [HarnessBuildBindingEntity, null],
        save: [HarnessBuildBindingEntity, makeBinding(savedRepo)],
    })
    fakeTransaction(em)
    const reads = mock<HarnessReadService>()
    reads.storedBuilds.mockResolvedValue([BUILD])
    const harnessOptions = { ciOidcAudience }
    const moduleRef = await Test.createTestingModule({
        providers: [
            HarnessProofService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: LOGGER, useValue: mock<Logger>() },
            { provide: HARNESS_OPTIONS, useValue: harnessOptions },
            { provide: HarnessReadService, useValue: reads },
        ],
    }).compile()
    return { service: moduleRef.get(HarnessProofService), em }
}

describe("HarnessProofService bind", () => {
    it("binds a build of the live catalog to a GitHub repository with no project and no entitlement, and answers the id the workflow sends", async () => {
        const { service, em } = await build()

        await expect(service.bind(LEARNER, "agent-cli", "learner/agent")).resolves.toEqual({
            buildId: "agent-cli",
            repository: "learner/agent",
            bindingId: BINDING,
            audience: "starci-next",
        })

        expect(em.save).toHaveBeenCalledWith(
            HarnessBuildBindingEntity,
            expect.objectContaining({ learnerId: LEARNER, buildId: "agent-cli", repository: "learner/agent", boundAt: NOW }),
        )
    })

    it("reads a github.com address as owner/name and names the audience of the deployment", async () => {
        const { service, em } = await build("https://api.example.test", "Learner/Agent")

        const bound = await service.bind(LEARNER, "agent-cli", "https://github.com/Learner/Agent.git")

        expect(em.save).toHaveBeenCalledWith(
            HarnessBuildBindingEntity,
            expect.objectContaining({ learnerId: LEARNER, buildId: "agent-cli", repository: "Learner/Agent", boundAt: NOW }),
        )
        expect(bound.audience).toBe("https://api.example.test")
    })

    it("refuses an unknown build as HARNESS_NOT_FOUND and a repository that is not one as HARNESS_REPOSITORY_INVALID before writing", async () => {
        const { service, em } = await build()

        await expect(service.bind(LEARNER, "ghost", "learner/agent")).rejects.toMatchObject({
            code: HarnessErrorCode.NotFound,
        })
        await expect(service.bind(LEARNER, "agent-cli", "not a repo")).rejects.toMatchObject({
            code: HarnessErrorCode.RepositoryInvalid,
        })
        await expect(service.bind(LEARNER, "agent-cli", "https://example.com/a/b")).rejects.toMatchObject({
            code: HarnessErrorCode.RepositoryInvalid,
        })
        expect(em.save).not.toHaveBeenCalled()
    })
})
