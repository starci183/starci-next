import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { LOGGER } from "@modules/platform/logging"
import type { Logger } from "@modules/platform/logging"
import type { ParkedFlowAlert } from "./jobs.contracts"
import { JobsLogEvent } from "./jobs.log-events"
import { LoggedFlowAlerts } from "./logged-flow-alerts.adapter"

const alert: ParkedFlowAlert = {
    kind: "flow-parked",
    jobId: "job-1",
    flowKind: "orders",
    failureClass: "code",
    reason: "schema drift",
    correlationId: "c-1",
    build: "b-7",
    action: "resume",
}

const build = async () => {
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [LoggedFlowAlerts, { provide: LOGGER, useValue: logger }],
    }).compile()
    return { alerts: moduleRef.get(LoggedFlowAlerts), logger }
}

describe("LoggedFlowAlerts", () => {
    it("raises the alert of a parked job as one warning that carries every field of the work item", async () => {
        const { alerts, logger } = await build()

        await expect(alerts.raise(alert)).resolves.toBeUndefined()

        expect(logger.warn.mock.calls).toEqual([[JobsLogEvent.Parked, { ...alert }]])
    })
})
