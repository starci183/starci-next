import { Test } from "@nestjs/testing"
import { FakeClock, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { ProjectCheckSetService } from "@modules/domain/project"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { REALTIME_HUB, type RealtimeHub } from "@modules/platform/realtime"
import { RelayErrorCode } from "./errors/relay.error"
import { RelayEventEntity } from "./persistence/entities/relay-event.entity"
import { RELAY_OPTIONS } from "./relay.decorators"
import { RELAY_ENTITLEMENT, type RelayEntitlementPort } from "./relay-entitlement.port"
import { RELAY_HARNESS_READER, type RelayHarnessReaderPort } from "./relay-harness.port"
import {
    RELAY_LESSON_CONTENT,
    RELAY_LESSON_SOURCES,
    type RelayLessonContentPort,
    type RelayLessonSourcesPort,
} from "./relay-lesson.port"
import { RelayFeedService } from "./relay-feed.service"
import { RelayLessonService } from "./relay-lesson.service"

const NOW = "2026-11-17T00:00:00.000Z"
const DEVICE = { learnerId: "learner-1", deviceId: "dev-1" }
const OPTIONS = {
    verifyUrl: "https://starci.org/pair",
    pairingTtlSeconds: 600,
    freeDeviceLimit: 1,
    premiumDeviceLimit: 5,
    manifestSigningKey: null,
}

describe("RelayFeedService", () => {
    it("signs and publishes a project manifest for a premium learner", async () => {
        const em = mockEntityManager()
        const clock = new FakeClock(NOW)
        const hub = mock<RealtimeHub>({ publish: jest.fn().mockResolvedValue(undefined) })
        const entitlement = mock<RelayEntitlementPort>({ isPremium: jest.fn().mockResolvedValue(true) })
        const checks = mock<ProjectCheckSetService>()
        const lessons = mock<RelayLessonService>()
        const content = mock<RelayLessonContentPort>()
        const sources = mock<RelayLessonSourcesPort>()
        const harness = mock<RelayHarnessReaderPort>()

        const moduleRef = await Test.createTestingModule({
            providers: [
                RelayFeedService,
                { provide: CAREER_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: clock },
                { provide: REALTIME_HUB, useValue: hub },
                { provide: RELAY_ENTITLEMENT, useValue: entitlement },
                { provide: ProjectCheckSetService, useValue: checks },
                { provide: RELAY_OPTIONS, useValue: OPTIONS },
                { provide: RelayLessonService, useValue: lessons },
                { provide: RELAY_LESSON_CONTENT, useValue: content },
                { provide: RELAY_LESSON_SOURCES, useValue: sources },
                { provide: RELAY_HARNESS_READER, useValue: harness },
            ],
        }).compile()
        const service = moduleRef.get(RelayFeedService)

        const signed = await service.manifest(DEVICE, "proj-1")
        expect(signed.body.taskId).toBe("proj-1")
        expect(signed.signature.length).toBeGreaterThan(20)
        expect(hub.publish).toHaveBeenCalledTimes(1)
    })

    it("refuses project manifest for a non-premium learner and reads runEvents", async () => {
        const em = mockEntityManager()
        const row = Object.assign(new RelayEventEntity(), {
            runId: "run-1",
            kind: "check.result",
            checkId: "dup",
            passed: true,
            exitCode: 0,
            commitSha: "abc1234",
            body: null,
            createdAt: new Date(NOW),
        })
        queueQueryBuilders(em, [{ getMany: [row] }])
        const clock = new FakeClock(NOW)
        const hub = mock<RealtimeHub>({ publish: jest.fn().mockResolvedValue(undefined) })
        const entitlement = mock<RelayEntitlementPort>({ isPremium: jest.fn().mockResolvedValue(false) })
        const checks = mock<ProjectCheckSetService>()

        const moduleRef = await Test.createTestingModule({
            providers: [
                RelayFeedService,
                { provide: CAREER_ENTITY_MANAGER, useValue: em },
                { provide: CLOCK, useValue: clock },
                { provide: REALTIME_HUB, useValue: hub },
                { provide: RELAY_ENTITLEMENT, useValue: entitlement },
                { provide: ProjectCheckSetService, useValue: checks },
                { provide: RELAY_OPTIONS, useValue: OPTIONS },
            ],
        }).compile()
        const service = moduleRef.get(RelayFeedService)

        await expect(service.manifest(DEVICE, "proj-1")).rejects.toMatchObject({
            code: RelayErrorCode.ProjectPremiumRequired,
        })
        const events = await service.runEvents("learner-1", "lesson:outbox")
        expect(events).toHaveLength(1)
        expect(events[0]?.checkId).toBe("dup")
    })
})
