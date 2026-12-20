import { Test } from "@nestjs/testing"
import { mock, type MockOf } from "@starci/jest-preset"
import { HarnessErrorCode } from "./errors/harness.error"
import { HarnessImportService } from "./harness-import.service"
import {
    HarnessBuildsSeedSet,
    HarnessDocsSeedSet,
    HarnessDoctorPacksSeedSet,
    HarnessGuidesSeedSet,
    HarnessProbesSeedSet,
    HarnessTrapsSeedSet,
} from "./harness-seed.service"

const HASH = "abcdef0123456789abcdef"

const DOC = {
    slug: "intro",
    order: 2,
    title: { vi: "Gioi thieu", en: "Intro" },
    summary: { vi: "tom tat", en: "summary" },
    minutes: null,
    sections: [],
    contentHash: HASH,
}

/** Answers as an importer that holds no live version yet and stores every item. */
const stubImporter = (importer: MockOf<HarnessImportService>): void => {
    importer.publishedContentHash.mockResolvedValue(null)
    importer.publishedKeys.mockResolvedValue(["agent-cli"])
    importer.store.mockResolvedValue("created")
}

const build = async () => {
    const importer = mock<HarnessImportService>()
    stubImporter(importer)
    const moduleRef = await Test.createTestingModule({
        providers: [HarnessBuildsSeedSet, { provide: HarnessImportService, useValue: importer }],
    }).compile()
    return { set: moduleRef.get(HarnessBuildsSeedSet), importer }
}

const buildDocs = async () => {
    const importer = mock<HarnessImportService>()
    stubImporter(importer)
    const moduleRef = await Test.createTestingModule({
        providers: [HarnessDocsSeedSet, { provide: HarnessImportService, useValue: importer }],
    }).compile()
    return { docs: moduleRef.get(HarnessDocsSeedSet), importer }
}

/** Every set over one shared importer double, each compiled with exactly its own constructor dependency. */
const buildAll = async () => {
    const importer = mock<HarnessImportService>()
    stubImporter(importer)
    const guides = await Test.createTestingModule({
        providers: [HarnessGuidesSeedSet, { provide: HarnessImportService, useValue: importer }],
    }).compile()
    const probes = await Test.createTestingModule({
        providers: [HarnessProbesSeedSet, { provide: HarnessImportService, useValue: importer }],
    }).compile()
    const packs = await Test.createTestingModule({
        providers: [HarnessDoctorPacksSeedSet, { provide: HarnessImportService, useValue: importer }],
    }).compile()
    const traps = await Test.createTestingModule({
        providers: [HarnessTrapsSeedSet, { provide: HarnessImportService, useValue: importer }],
    }).compile()
    return {
        sets: [
            guides.get(HarnessGuidesSeedSet),
            probes.get(HarnessProbesSeedSet),
            packs.get(HarnessDoctorPacksSeedSet),
            traps.get(HarnessTrapsSeedSet),
        ],
        importer,
    }
}

describe("HarnessBuildsSeedSet", () => {
    it("delegates keys and identity lookup to HarnessImportService", async () => {
        const { set, importer } = await build()

        await expect(set.keys()).resolves.toEqual(["agent-cli"])
        await expect(set.identityOf("agent-cli")).resolves.toBe("agent-cli")
        await expect(set.identityOf("missing")).resolves.toBeNull()
        expect(importer.publishedKeys).toHaveBeenCalledWith("build")
    })
})

describe("harness seed sets", () => {
    it("names each set and reads the live keys of its stored kind", async () => {
        const { sets, importer } = await buildAll()

        expect(sets.map((each) => each.set)).toEqual([
            "harness-guides",
            "harness-probes",
            "harness-doctor-packs",
            "harness-traps",
        ])
        for (const each of sets) await each.keys()

        expect(importer.publishedKeys.mock.calls.map(([kind]) => kind)).toEqual(["guide", "probe", "doctor-pack", "trap"])
    })
})

describe("HarnessDocsSeedSet plan", () => {
    it("plans created when no live version holds the key", async () => {
        const { docs, importer } = await buildDocs()

        await expect(docs.plan("intro", DOC)).resolves.toBe("created")
        expect(importer.publishedContentHash).toHaveBeenCalledWith("doc", "intro")
    })

    it("plans unchanged when the live hash matches and updated when it differs", async () => {
        const { docs, importer } = await buildDocs()
        importer.publishedContentHash.mockResolvedValueOnce(HASH).mockResolvedValueOnce("other")

        await expect(docs.plan("intro", DOC)).resolves.toBe("unchanged")
        await expect(docs.plan("intro", DOC)).resolves.toBe("updated")
    })

    it("refuses a record that is not the doc shape as HARNESS_CONTENT_INVALID", async () => {
        const { docs, importer } = await buildDocs()

        await expect(docs.plan("intro", { ...DOC, title: "Intro" })).rejects.toMatchObject({
            code: HarnessErrorCode.ContentInvalid,
        })
        expect(importer.publishedContentHash).not.toHaveBeenCalled()
    })
})

describe("HarnessDocsSeedSet apply", () => {
    it("stores a new record under the head of its content hash", async () => {
        const { docs, importer } = await buildDocs()

        await expect(docs.apply("intro", DOC)).resolves.toBe("created")

        expect(importer.store).toHaveBeenCalledWith(
            expect.objectContaining({ kind: "doc", key: "intro", order: 2, hash: HASH, packFiles: null }),
            HASH.slice(0, 12),
        )
    })

    it("stores nothing when the live version is unchanged", async () => {
        const { docs, importer } = await buildDocs()
        importer.publishedContentHash.mockResolvedValue(HASH)

        await expect(docs.apply("intro", DOC)).resolves.toBe("unchanged")
        expect(importer.store).not.toHaveBeenCalled()
    })

    it("refuses a store the importer refuses as HARNESS_VERSION_CONFLICT", async () => {
        const { docs, importer } = await buildDocs()
        importer.publishedContentHash.mockResolvedValue("other")
        importer.store.mockResolvedValue("refused")

        await expect(docs.apply("intro", DOC)).rejects.toMatchObject({ code: HarnessErrorCode.VersionConflict })
    })
})
