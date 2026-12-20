import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import type { HarnessRunRow } from "./harness.contracts"
import { HarnessReadService } from "./harness-read.service"
import { HARNESS_RELAY_RESULTS, type HarnessRelayResults } from "./harness-relay.port"
import { HarnessViewerService } from "./harness-viewer.service"

const LEARNER = "learner-1"

const rowOf = (checkId: string): HarnessRunRow => ({
    taskId: "agent-cli/s1",
    checkId,
    ref: null,
    passed: true,
    commit: null,
    why: null,
    detail: null,
    at: "2026-11-08T10:00:00.000Z",
})

const BUILD_ROWS = [rowOf("build")]
const DOCTOR_ROWS = [rowOf("doctor")]
const TRIAL_ROWS = [rowOf("trial")]

const build = async (withRelay = true) => {
    const harness = mock<HarnessReadService>({
        hub: jest.fn().mockResolvedValue({ parts: [] }),
        build: jest.fn().mockResolvedValue({ id: "agent-cli" }),
        builds: jest.fn().mockResolvedValue([]),
        doctor: jest.fn().mockResolvedValue({ tool: "claude" }),
        guide: jest.fn().mockResolvedValue({ slug: "setup" }),
        trials: jest.fn().mockResolvedValue([]),
    })
    const relay = mock<HarnessRelayResults>({
        buildResults: jest.fn().mockResolvedValue(BUILD_ROWS),
        doctorResults: jest.fn().mockResolvedValue(DOCTOR_ROWS),
        trialResults: jest.fn().mockResolvedValue(TRIAL_ROWS),
    })
    const moduleRef = withRelay
        ? await Test.createTestingModule({
              providers: [
                  HarnessViewerService,
                  { provide: HarnessReadService, useValue: harness },
                  { provide: HARNESS_RELAY_RESULTS, useValue: relay },
              ],
          }).compile()
        : await Test.createTestingModule({
              providers: [HarnessViewerService, { provide: HarnessReadService, useValue: harness }],
          }).compile()
    return { service: moduleRef.get(HarnessViewerService), harness, relay }
}

describe("HarnessViewerService hub", () => {
    it("delegates guest hub reads to HarnessReadService with empty relayed results", async () => {
        const { service, harness, relay } = await build()

        await expect(service.hub({ locale: "en" })).resolves.toEqual({ parts: [] })
        expect(harness.hub).toHaveBeenCalledWith(undefined, "en", [], [])
        expect(relay.buildResults).not.toHaveBeenCalled()
    })

    it("merges the viewer's relayed build and doctor results into the hub", async () => {
        const { service, harness } = await build()

        await service.hub({ viewerId: LEARNER, locale: "vi" })

        expect(harness.hub).toHaveBeenCalledWith(LEARNER, "vi", BUILD_ROWS, DOCTOR_ROWS)
    })

    it("reads with empty results when no relay is wired", async () => {
        const { service, harness } = await build(false)

        await service.hub({ viewerId: LEARNER, locale: "vi" })

        expect(harness.hub).toHaveBeenCalledWith(LEARNER, "vi", [], [])
    })
})

describe("HarnessViewerService builds", () => {
    it("passes the viewer's relayed build results to one build", async () => {
        const { service, harness, relay } = await build()

        await expect(service.build({ viewerId: LEARNER, locale: "en", id: "agent-cli" })).resolves.toEqual({
            id: "agent-cli",
        })
        expect(relay.buildResults).toHaveBeenCalledWith(LEARNER)
        expect(harness.build).toHaveBeenCalledWith(LEARNER, "en", "agent-cli", BUILD_ROWS)
    })

    it("reads one build for a guest with no relayed results", async () => {
        const { service, harness, relay } = await build()

        await service.build({ locale: "en", id: "agent-cli" })

        expect(relay.buildResults).not.toHaveBeenCalled()
        expect(harness.build).toHaveBeenCalledWith(undefined, "en", "agent-cli", [])
    })

    it("passes relayed results to the build list and none for a guest", async () => {
        const { service, harness } = await build()

        await service.builds({ viewerId: LEARNER, locale: "vi" })
        await service.builds({ locale: "vi" })

        expect(harness.builds).toHaveBeenNthCalledWith(1, LEARNER, "vi", BUILD_ROWS)
        expect(harness.builds).toHaveBeenNthCalledWith(2, undefined, "vi", [])
    })
})

describe("HarnessViewerService doctor and guide", () => {
    it("reads the doctor of a tool with the learner's relayed probe results", async () => {
        const { service, harness, relay } = await build()

        await service.doctor(LEARNER, "codex", "en")

        expect(relay.doctorResults).toHaveBeenCalledWith(LEARNER)
        expect(harness.doctor).toHaveBeenCalledWith("codex", "en", DOCTOR_ROWS)
    })

    it("reads the doctor with no results when no relay is wired", async () => {
        const { service, harness } = await build(false)

        await service.doctor(LEARNER, "claude", "vi")

        expect(harness.doctor).toHaveBeenCalledWith("claude", "vi", [])
    })

    it("reads a guide with the viewer's probe results, and none for a guest", async () => {
        const { service, harness } = await build()

        await service.guide({ viewerId: LEARNER, locale: "en", tool: "claude", slug: "setup" })
        await service.guide({ locale: "en", tool: "claude", slug: "setup" })

        expect(harness.guide).toHaveBeenNthCalledWith(1, "claude", "setup", "en", DOCTOR_ROWS)
        expect(harness.guide).toHaveBeenNthCalledWith(2, "claude", "setup", "en", [])
    })
})

describe("HarnessViewerService trials", () => {
    it("reads traps with the learner's relayed trial results for the chosen tool", async () => {
        const { service, harness, relay } = await build()

        await service.trials({ learnerId: LEARNER, locale: "en", tool: "codex" })

        expect(relay.trialResults).toHaveBeenCalledWith(LEARNER)
        expect(harness.trials).toHaveBeenCalledWith("en", "codex", TRIAL_ROWS)
    })

    it("takes any tool when none is chosen and no results without a relay", async () => {
        const { service, harness } = await build(false)

        await service.trials({ learnerId: LEARNER, locale: "vi" })

        expect(harness.trials).toHaveBeenCalledWith("vi", null, [])
    })
})
