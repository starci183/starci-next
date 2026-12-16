import { Test } from "@nestjs/testing"
import { fakeIds } from "@starci/jest-preset"
import { IDS } from "@modules/platform/ids"
import { PROJECT_OPTIONS } from "./project.decorators"
import { ProjectProbeSinkService } from "./project-probe-sink.service"

const SINK_ID = "10000000-0000-4000-8000-000000000001"

const build = async () => {
    const projectOptions = { probeSinkBaseUrl: "https://sink.example.test" }
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectProbeSinkService,
            { provide: PROJECT_OPTIONS, useValue: projectOptions },
            { provide: IDS, useValue: fakeIds(SINK_ID) },
        ],
    }).compile()
    return moduleRef.get(ProjectProbeSinkService)
}

describe("ProjectProbeSinkService", () => {
    it("opens a sink, stores allowed headers on delivery, and clears it on close", async () => {
        const sink = await build()
        expect(sink.available).toBe(true)

        const opened = await sink.open()
        expect(opened).toEqual({ id: SINK_ID, url: `https://sink.example.test/probe-sink/${SINK_ID}` })
        expect(sink.deliver(SINK_ID, { "content-type": "application/json", authorization: "secret" }, "{}")).toBe(true)
        await expect(sink.received(SINK_ID)).resolves.toEqual([
            { headers: { "content-type": "application/json" }, body: "{}" },
        ])
        await sink.close(SINK_ID)
        expect(sink.deliver(SINK_ID, {}, "{}")).toBe(false)
    })
})
