/** Where one content-addressed object lives and what it must be: the claim check an event carries instead of the bytes. */
export interface StoredContentRef {
    /** The object key, `sha256/<sha256>`. */
    readonly key: string
    /** The lowercase hex SHA-256 of the bytes. */
    readonly sha256: string
    /** The size of the bytes. */
    readonly size: number
}

/** The bytes of a content-addressed object, or null when the store does not hold it. */
export type MaybeStoredContent = Uint8Array | null

/**
 * The content-addressed objects of the app's bucket: a service that hands content to another stores it here and sends the
 * reference (the claim check), and the other reads it back by that reference, checked against its SHA-256.
 */
export interface ObjectStorageContent {
    /** Stores the bytes under `sha256/<sha256>` unless the store already holds them, and answers their reference. */
    putContent(bytes: Uint8Array, contentType: string): Promise<StoredContentRef>
    /** The bytes a reference names, checked against it, or null when the store does not hold them. */
    getContent(ref: StoredContentRef): Promise<MaybeStoredContent>
    /** The bytes a reference names, checked against it; OBJECT_STORAGE_CONTENT_MISSING when the store does not hold them. */
    requireContent(ref: StoredContentRef): Promise<Uint8Array>
    /** The JSON document a reference names, checked against it; OBJECT_STORAGE_CONTENT_NOT_JSON when its bytes are not one. */
    requireJsonContent(ref: StoredContentRef): Promise<unknown>
}
