import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { type RelayClientPort } from "@modules/integrations/relay-client"
import { RunTaskCli } from "./run.cli"

describe("RunTaskCli", () => {
    it("delegates the named task and the --yes flag to the relay client once", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({
            providers: [RunTaskCli],
        })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(RunTaskCli)

        await expect(command.run(["task-1"], { yes: true })).resolves.toBeUndefined()

        expect(relay.run).toHaveBeenCalledWith(["task-1"], { yes: true })
        expect(command.parseYes()).toBe(true)
    })
    it("hands a lesson scenario with its collected guards, or a challenge tier, to the relay client to route", async () => {
        const relay = mock<RelayClientPort>()
        const moduleRef = await Test.createTestingModule({ providers: [RunTaskCli] })
            .useMocker(() => relay)
            .compile()
        const command = moduleRef.get(RunTaskCli)

        await command.run(["outbox"], {
            yes: false,
            scenario: "dup-submit",
            guard: command.parseGuard("idempotency-key=off", command.parseGuard("a=off")),
        })
        await command.run(["outbox"], { yes: true, challenge: command.parseChallenge("easy") })

        expect(relay.run).toHaveBeenNthCalledWith(1, ["outbox"], {
            yes: false,
            scenario: "dup-submit",
            guard: ["a=off", "idempotency-key=off"],
        })
        expect(relay.run).toHaveBeenNthCalledWith(2, ["outbox"], { yes: true, challenge: "easy" })
        expect(relay.run).toHaveBeenCalledTimes(2)
        expect(relay.lessonRun).not.toHaveBeenCalled()
    })
})
