import { mock, type MockOf } from "@starci/jest-preset"
import {
    ObjectStorageContentService,
    type ObjectStorage,
    type ObjectStorageContent,
} from "@modules/integrations/object-storage"

/** One object a spec's store holds: its bytes and the content type it was written with. */
export interface HeldObject {
    readonly bytes: Uint8Array
    readonly contentType: string
}

const mockStorage = (): MockOf<ObjectStorage> => mock<ObjectStorage>()

/** The bucket map behind a spec's store (bucket → key → object). */
export type HeldBuckets = Map<string, Map<string, HeldObject>>

/**
 * Backs a `mock<ObjectStorage>()` with an in-memory bucket map, so `put`, `head` and `get` behave as a store would, and answers that
 * map (bucket → key → object) for the spec to read or tamper with.
 */
export const holdObjectsIn = (storage: MockOf<ObjectStorage>): HeldBuckets => {
    const buckets = new Map<string, Map<string, HeldObject>>()
    const bucketOf = (bucket: string): Map<string, HeldObject> => {
        const held = buckets.get(bucket) ?? new Map<string, HeldObject>()
        buckets.set(bucket, held)
        return held
    }
    storage.put.mockImplementation((bucket: string, key: string, body: Uint8Array, contentType: string) => {
        bucketOf(bucket).set(key, { bytes: Uint8Array.from(body), contentType })
        return Promise.resolve()
    })
    storage.head.mockImplementation((bucket: string, key: string) => {
        const held = bucketOf(bucket).get(key)
        return Promise.resolve(
            held === undefined ? null : { size: held.bytes.length, contentType: held.contentType, lastModified: null, etag: null },
        )
    })
    storage.get.mockImplementation((bucket: string, key: string) => {
        const held = bucketOf(bucket).get(key)
        return Promise.resolve(held === undefined ? null : { bytes: held.bytes, contentType: held.contentType })
    })
    return buckets
}

/**
 * Backs a `mock<ObjectStorageContent>()` with the real content-addressed store over an in-memory bucket, so a spec of a service that
 * hands content on gets the real hashing and checks, and answers the bucket map behind it.
 */
export const holdContentIn = (content: MockOf<ObjectStorageContent>, bucket: string): HeldBuckets => {
    const storage = mockStorage()
    const buckets = holdObjectsIn(storage)
    const store = new ObjectStorageContentService(storage, bucket)
    content.putContent.mockImplementation((bytes: Uint8Array, contentType: string) => store.putContent(bytes, contentType))
    content.getContent.mockImplementation((ref) => store.getContent(ref))
    content.requireContent.mockImplementation((ref) => store.requireContent(ref))
    content.requireJsonContent.mockImplementation((ref) => store.requireJsonContent(ref))
    return buckets
}
