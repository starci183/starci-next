import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { OBJECT_STORAGE, type ObjectStorage } from "@starci/object-storage"
import { holdObjectsIn } from "@tests/fixtures/builders/object-storage.builder"
import { ObjectStorageErrorCode } from "./errors/object-storage.error"
import { OBJECT_STORAGE_BUCKET } from "./object-storage.decorators"
import { ObjectStorageContentService } from "./object-storage-content.service"

const BUCKET = "app-objects"
const TWO_MIB = 2 * 1024 * 1024

const build = async () => {
    const storage = mock<ObjectStorage>()
    const buckets = holdObjectsIn(storage)
    const moduleRef = await Test.createTestingModule({
        providers: [
            ObjectStorageContentService,
            { provide: OBJECT_STORAGE, useValue: storage },
            { provide: OBJECT_STORAGE_BUCKET, useValue: BUCKET },
        ],
    }).compile()
    return { subject: moduleRef.get(ObjectStorageContentService), storage, buckets }
}

const bytesOf = (size: number): Uint8Array => Uint8Array.from({ length: size }, (_, index) => (index * 31) % 251)

describe("ObjectStorageContentService", () => {
    it("stores a 2 MiB object under its SHA-256 and reads the same bytes back by the reference", async () => {
        const { subject, buckets } = await build()
        const bytes = bytesOf(TWO_MIB)

        const ref = await subject.putContent(bytes, "application/gzip")

        expect(ref.key).toBe(`sha256/${ref.sha256}`)
        expect(ref.size).toBe(TWO_MIB)
        expect(buckets.get(BUCKET)?.has(ref.key)).toBe(true)
        await expect(subject.getContent(ref)).resolves.toEqual(bytes)
    })

    it("writes an object it already holds only once", async () => {
        const { subject, storage } = await build()

        const first = await subject.putContent(bytesOf(10), "application/json")
        const second = await subject.putContent(bytesOf(10), "application/json")

        expect(second).toEqual(first)
        expect(storage.put).toHaveBeenCalledTimes(1)
    })

    it("answers null for an object the store does not hold, and requiring it is OBJECT_STORAGE_CONTENT_MISSING", async () => {
        const { subject } = await build()
        const sha256 = "0".repeat(64)
        const ref = { key: `sha256/${sha256}`, sha256, size: 1 }

        await expect(subject.getContent(ref)).resolves.toBeNull()
        await expect(subject.requireContent(ref)).rejects.toMatchObject({ code: ObjectStorageErrorCode.ContentMissing })
    })

    it("refuses bytes that are not the ones the reference names, and a key that is not the SHA-256's", async () => {
        const { subject, buckets } = await build()
        const ref = await subject.putContent(bytesOf(10), "application/gzip")
        buckets.get(BUCKET)?.set(ref.key, { bytes: Buffer.from("tampered!!"), contentType: "application/gzip" })

        await expect(subject.getContent(ref)).rejects.toMatchObject({ code: ObjectStorageErrorCode.ContentMismatch })
        await expect(subject.getContent({ ...ref, key: "avatars/x" })).rejects.toMatchObject({
            code: ObjectStorageErrorCode.ContentRefInvalid,
        })
    })

    it("reads a stored JSON document back, and bytes that are not one are OBJECT_STORAGE_CONTENT_NOT_JSON", async () => {
        const { subject } = await build()
        const document = await subject.putContent(Buffer.from('{"id":"shop"}'), "application/json")
        const text = await subject.putContent(Buffer.from("not json"), "application/json")

        await expect(subject.requireJsonContent(document)).resolves.toEqual({ id: "shop" })
        await expect(subject.requireJsonContent(text)).rejects.toMatchObject({ code: ObjectStorageErrorCode.ContentNotJson })
    })
})
