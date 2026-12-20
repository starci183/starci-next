import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { FakeClock, fakeIds, mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { CLOCK } from "@modules/platform/clock"
import { HTTP_CLIENT, type HttpClient } from "@modules/platform/http"
import { IDS } from "@modules/platform/ids"
import { TIMER, type Timer } from "@modules/platform/retry"
import { ManifestPolicy } from "./manifest.policy"
import { ProjectKitService } from "./project-kit.service"
import { RELAY_CLIENT_OPTIONS, RELAY_CORRELATION, RELAY_TERMINAL } from "./relay-client.decorators"
import type { TerminalPort } from "./relay-client.contracts"
import { RelayClientService } from "./relay-client.service"

/** One command of the service and the refusal it must print on a bare machine, in an empty folder. */
interface RefusalCase {
    readonly name: string
    readonly run: (service: RelayClientService) => Promise<void>
    readonly exit: number
    readonly line: string
}

/** An unpaired machine in an empty project folder: the service built through Nest over a fake terminal and HTTP port. */
const worldOf = async (root: string) => {
    const home = join(root, "home")
    const cwd = mkdtempSync(join(root, "cwd-"))
    const out: Array<string> = []
    const err: Array<string> = []
    const exits: Array<number> = []
    const http = mock<HttpClient>()
    const terminal = mock<TerminalPort>()
    terminal.out.mockImplementation((line) => out.push(line))
    terminal.err.mockImplementation((line) => err.push(line))
    terminal.exit.mockImplementation((code) => exits.push(code))
    terminal.confirm.mockResolvedValue(false)
    const moduleRef = await Test.createTestingModule({
        providers: [
            RelayClientService,
            ManifestPolicy,
            ProjectKitService,
            {
                provide: RELAY_CLIENT_OPTIONS,
                useValue: { env: { STARCI_NEXT_HOME: home, STARCI_NEXT_URL: "https://app.test" }, cwd },
            },
            { provide: RELAY_TERMINAL, useValue: terminal },
            { provide: CLOCK, useValue: new FakeClock(0) },
            { provide: IDS, useValue: fakeIds() },
            { provide: RELAY_CORRELATION, useValue: "00000000-0000-4000-8000-0000000000ff" },
            { provide: TIMER, useValue: mock<Timer>() },
            { provide: HTTP_CLIENT, useValue: http },
        ],
    }).compile()
    return { service: moduleRef.get(RelayClientService), out, err, exits, http, terminal }
}

const NO_LAB = "No starci-lab.yaml in this folder or a parent. Run this inside the lab folder."

const CASES: ReadonlyArray<RefusalCase> = [
    {
        name: "pull without a lesson",
        run: (service) => service.pull(undefined, undefined),
        exit: 1,
        line: "A lesson id is lowercase letters, digits and dashes.",
    },
    {
        name: "ref of an unknown lesson",
        run: (service) => service.ref(undefined, undefined, undefined),
        exit: 1,
        line: 'No reference repository for "".',
    },
    {
        name: "compose outside a lesson",
        run: (service) => service.compose("up"),
        exit: 1,
        line: "No lesson here. Run starci-relay pull <lesson> and cd into it.",
    },
    {
        name: "a lesson check outside the lesson",
        run: (service) => service.lessonRun("oversell", { guards: [], yes: false }, true),
        exit: 1,
        line: "Lesson oversell is not here. Run starci-relay pull oversell first.",
    },
    {
        name: "run --bugs without the bug pack",
        run: (service) => service.run(["oversell"], { yes: false, bugs: true }),
        exit: 1,
        line: "The bug pack of oversell is not here. Run starci-relay pull oversell --bugs first.",
    },
    {
        name: "run --scenario outside the lesson",
        run: (service) => service.run(["oversell"], { yes: false, scenario: "s1" }),
        exit: 1,
        line: "Lesson oversell is not here. Run starci-relay pull oversell first.",
    },
    {
        name: "run --challenge outside the lesson",
        run: (service) => service.run(["oversell"], { yes: true, challenge: "hard" }),
        exit: 1,
        line: "Lesson oversell is not here. Run starci-relay pull oversell first.",
    },
    {
        name: "a task run on an unpaired machine",
        run: (service) => service.run([], { yes: true }),
        exit: 1,
        line: "This machine is not paired. Run starci-relay login.",
    },
    {
        name: "prompt outside the lesson",
        run: (service) => service.prompt("oversell", undefined),
        exit: 1,
        line: "Lesson oversell is not here. Run starci-relay pull oversell first.",
    },
    {
        name: "harness pull without a build",
        run: (service) => service.harnessPull(undefined),
        exit: 1,
        line: "A build id is lowercase letters, digits and dashes.",
    },
    {
        name: "harness e2e outside a build",
        run: (service) => service.harnessE2e(undefined, { install: false, yes: false }),
        exit: 1,
        line: "No build here. Run starci-relay harness pull <build> and cd into it.",
    },
    {
        name: "harness ci-report outside a build",
        run: (service) => service.harnessCiReport({}),
        exit: 1,
        line: "No build marker (.starci-harness.json) here; run this from the folder harness pull made.",
    },
    {
        name: "ci-report with no reports",
        run: (service) => service.ciReport({ e2e: false, wait: "5" }),
        exit: 1,
        line: "ci-report: no JUnit XML under starci/reports; the test step must write it.",
    },
    { name: "case list outside a lab", run: (service) => service.caseList(), exit: 2, line: NO_LAB },
    { name: "case run outside a lab", run: (service) => service.caseRun(undefined), exit: 2, line: NO_LAB },
    { name: "case diff outside a lab", run: (service) => service.caseDiff(undefined), exit: 2, line: NO_LAB },
    { name: "case reset-to outside a lab", run: (service) => service.caseResetTo(undefined), exit: 2, line: NO_LAB },
    {
        name: "lab start without a lab name",
        run: (service) => service.labStart(undefined, { autoConfirm: false }),
        exit: 2,
        line: "Name the lab as <course>/<lesson>, e.g. starci-relay lab start saga/saga-compensation",
    },
    {
        name: "listen on an unpaired machine",
        run: (service) => service.listen({ autoConfirm: false }),
        exit: 1,
        line: "This machine is not paired. Run starci-relay login.",
    },
    {
        name: "harness doctor of an unknown tool",
        run: (service) => service.harnessDoctor({ tool: "nope", yes: false, json: false, upload: false }),
        exit: 1,
        line: "Unknown tool nope. Use claude or codex.",
    },
    {
        name: "harness trial of an unknown tool",
        run: (service) => service.harnessTrial(undefined, { tool: "nope", yes: false, keep: false, maxBudgetUsd: "x" }),
        exit: 1,
        line: "Pass --tool claude or --tool codex.",
    },
    {
        name: "a pair code split over words that is not six digits",
        run: (service) => service.pair(["AB", "CD"]),
        exit: 1,
        line: "A pair code is six digits. Get one on the Devices page of StarCi and run again: starci-relay pair <code>",
    },
]

describe("RelayClientService commands on a bare machine", () => {
    let root: string

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), "starci-relay-commands-"))
    })

    afterEach(() => {
        rmSync(root, { recursive: true, force: true })
    })

    it.each(CASES)("refuses $name with its line and exit code, calling no StarCi door", async (item) => {
        const world = await worldOf(root)

        await item.run(world.service)

        expect(world.exits).toEqual([item.exit])
        expect(world.err.some((line) => line.startsWith(item.line))).toBe(true)
        expect(world.out).toEqual([])
        expect(world.http.request).not.toHaveBeenCalled()
        expect(world.terminal.runCommand).not.toHaveBeenCalled()
    })

    it("shows the status of this machine through its own start-at-login host when none is given", async () => {
        const world = await worldOf(root)

        await world.service.status()

        expect(world.exits).toEqual([0])
        expect(world.out[0]).toBe("StarCi Relay dev")
        expect(world.out.some((line) => line.includes("https://app.test"))).toBe(true)
    })
})
