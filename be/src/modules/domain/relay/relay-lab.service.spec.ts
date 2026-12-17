import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { REALTIME_HUB, type RealtimeHub } from "@modules/platform/realtime"
import { RelayErrorCode } from "./errors/relay.error"
import { RelayLabStateEntity } from "./persistence/entities/relay-lab-state.entity"
import { RelayLabSubmissionEntity } from "./persistence/entities/relay-lab-submission.entity"
import { RelayDeviceService } from "./relay-device.service"
import { RELAY_ENTITLEMENT, type RelayEntitlementPort } from "./relay-entitlement.port"
import { RelayFeedService } from "./relay-feed.service"
import { RELAY_LAB_CONTRACT, type RelayLabContractPort } from "./relay-lab-contract.port"
import type { RelayLabContract } from "./relay-lab.contracts"
import { RelayLabService } from "./relay-lab.service"

const NOW = "2026-11-17T00:00:00.000Z"

const CONTRACT: RelayLabContract = {
    lab: "lab-1",
    branch: "main",
    commit: null,
    dir: ".",
    compose: "docker-compose.yml",
    project: "starci-c-l",
    services: ["api"],
    test: { command: "npm test", scenario: "npm test -- {id}", report: "reports/junit.xml", timeoutMs: 60_000 },
    tests: [{ id: "t1", name: { vi: "Test 1", en: "Test 1" } }],
    files: ["src/app.ts"],
    chaos: [{ id: "drop", label: { vi: "Drop", en: "Drop" }, on: "echo on", off: "echo off" }],
    grading: null,
}

describe("RelayLabService", () => {
    it("returns the lab view for an entitled learner", async () => {
        const em = mockEntityManager({
            findOne: [
                [RelayLabStateEntity, null],
                [RelayLabSubmissionEntity, null],
            ],
            count: [RelayLabSubmissionEntity, 0],
        })
        queueQueryBuilders(em, [{ getMany: [] }])
        const clock = new FakeClock(NOW)
        const hub = mock<RealtimeHub>()
        const entitlement = mock<RelayEntitlementPort>({
            mayReadEssentialPart: jest.fn().mockResolvedValue(true),
        })
        const devices = mock<RelayDeviceService>({
            devices: jest.fn().mockResolvedValue([
                {
                    id: "dev-1",
                    name: "Laptop",
                    platform: "linux",
                    pairedAt: NOW,
                    lastSeenAt: NOW,
                    online: true,
                },
            ]),
        })
        const feed = mock<RelayFeedService>()
        const contracts = mock<RelayLabContractPort>({
            contractOf: jest.fn().mockResolvedValue(CONTRACT),
        })

        const moduleRef = await Test.createTestingModule({
            providers: [
                RelayLabService,
                { provide: CAREER_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: clock },
                { provide: REALTIME_HUB, useValue: hub },
                { provide: RELAY_ENTITLEMENT, useValue: entitlement },
                { provide: RelayDeviceService, useValue: devices },
                { provide: RelayFeedService, useValue: feed },
                { provide: RELAY_LAB_CONTRACT, useValue: contracts },
            ],
        }).compile()
        const service = moduleRef.get(RelayLabService)

        const view = await service.view("learner-1", "course-1", "lesson-1")
        expect(view.device).toBe("online")
        expect(view.phase).toBe("setup")
        expect(view.tests).toHaveLength(1)
    })
})

describe("RelayLabService entitlement gating", () => {
    it("refuses unentitled learner when the lesson is not free", async () => {
        const em = mockEntityManager()
        const clock = new FakeClock(NOW)
        const hub = mock<RealtimeHub>()
        const entitlement = mock<RelayEntitlementPort>({
            mayReadEssentialPart: jest.fn().mockResolvedValue(false),
        })
        const devices = mock<RelayDeviceService>()
        const feed = mock<RelayFeedService>()
        const contracts = mock<RelayLabContractPort>({
            freeLessonOf: jest.fn().mockResolvedValue(false),
        })

        const moduleRef = await Test.createTestingModule({
            providers: [
                RelayLabService,
                { provide: CAREER_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: clock },
                { provide: REALTIME_HUB, useValue: hub },
                { provide: RELAY_ENTITLEMENT, useValue: entitlement },
                { provide: RelayDeviceService, useValue: devices },
                { provide: RelayFeedService, useValue: feed },
                { provide: RELAY_LAB_CONTRACT, useValue: contracts },
            ],
        }).compile()
        const service = moduleRef.get(RelayLabService)

        await expect(service.view("learner-1", "course-1", "lesson-1")).rejects.toMatchObject({
            code: RelayErrorCode.LabPremiumRequired,
        })
    })
})
