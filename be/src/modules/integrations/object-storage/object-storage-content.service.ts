import { Injectable } from "@nestjs/common"
import type { ObjectStorage } from "@starci/object-storage"
import { ObjectStorageError, ObjectStorageErrorCode } from "./errors/object-storage.error"
import type { MaybeStoredContent, ObjectStorageContent, StoredContentRef } from "./object-storage-content.contracts"
import { contentKeyOf, contentSha256Of, isContentKeyOf } from "./object-storage-content.policy"
import { InjectObjectStorage, InjectObjectStorageBucket } from "./object-storage.decorators"

@Injectable()
/**
 * The content-addressed objects of the app's bucket: bytes are stored once under `sha256/<sha256>` and read back by their reference,
 * checked against the SHA-256 it names. A service that hands content to another one stores it here and sends the reference (the
 * claim check), so no message carries the bytes and no size limit of the bus applies.
 */
export class ObjectStorageContentService implements ObjectStorageContent {
    constructor(
        @InjectObjectStorage() private readonly storage: ObjectStorage,
        @InjectObjectStorageBucket() private readonly bucket: string,
    ) {}

    /** Stores the bytes under their content-addressed key, unless the store already holds that object, and answers the reference. */
    async putContent(bytes: Uint8Array, contentType: string): Promise<StoredContentRef> {
        const sha256 = contentSha256Of(bytes)
        const ref: StoredContentRef = { key: contentKeyOf(sha256), sha256, size: bytes.length }
        const held = await this.storage.head(this.bucket, ref.key)
        if (held?.size !== ref.size) await this.storage.put(this.bucket, ref.key, bytes, contentType)
        return ref
    }

    /**
     * The bytes a reference names, or null when the store does not hold them; a reference whose key is not its SHA-256's is
     * OBJECT_STORAGE_CONTENT_REF_INVALID, and bytes of another SHA-256 or size are OBJECT_STORAGE_CONTENT_MISMATCH.
     */
    async getContent(ref: StoredContentRef): Promise<MaybeStoredContent> {
        if (!isContentKeyOf(ref.key, ref.sha256)) throw new ObjectStorageError({ code: ObjectStorageErrorCode.ContentRefInvalid })
        const stored = await this.storage.get(this.bucket, ref.key)
        if (stored === null) return null
        if (stored.bytes.length !== ref.size || contentSha256Of(stored.bytes) !== ref.sha256) {
            throw new ObjectStorageError({ code: ObjectStorageErrorCode.ContentMismatch })
        }
        return stored.bytes
    }

    /** The bytes a reference names, checked as `getContent` checks them; an object the store does not hold is OBJECT_STORAGE_CONTENT_MISSING. */
    async requireContent(ref: StoredContentRef): Promise<Uint8Array> {
        const bytes = await this.getContent(ref)
        if (bytes === null) throw new ObjectStorageError({ code: ObjectStorageErrorCode.ContentMissing })
        return bytes
    }

    /** The JSON document a reference names, checked as `requireContent` checks it; bytes that are not JSON are OBJECT_STORAGE_CONTENT_NOT_JSON. */
    async requireJsonContent(ref: StoredContentRef): Promise<unknown> {
        const text = Buffer.from(await this.requireContent(ref)).toString("utf8")
        try {
            const document: unknown = JSON.parse(text)
            return document
        } catch (cause) {
            throw new ObjectStorageError({ code: ObjectStorageErrorCode.ContentNotJson, cause })
        }
    }
}
