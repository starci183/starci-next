import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { HarnessImportService } from "./harness-import.service"
import { HarnessBuildsSeedSet } from "./harness-seed.service"

const build = async () => {
    const importer = mock<HarnessImportService>()
    importer.publishedContentHash.mockResolvedValue(null)
    importer.publishedKeys.mockResolvedValue(["agent-cli"])
    importer.store.mockResolvedValue("created")
    const moduleRef = await Test.createTestingModule({
        providers: [HarnessBuildsSeedSet, { provide: HarnessImportService, useValue: importer }],
    }).compile()
    return { set: moduleRef.get(HarnessBuildsSeedSet), importer }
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
