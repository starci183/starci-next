import { DomainError, type ErrorKind } from "@modules/platform/errors"

/** The code of `@starci/object-storage` the app itself acts on; the package's other codes travel as the package names them. */
export enum ObjectStorageErrorCode {
    /** The store could not be reached, timed out or refused the call. */
    Unavailable = "OBJECT_STORAGE_UNAVAILABLE",
    /** A content-addressed object read back holds bytes whose SHA-256 is not the one its key and reference name. */
    ContentMismatch = "OBJECT_STORAGE_CONTENT_MISMATCH",
    /** A content reference names a key that is not the content-addressed key of its SHA-256. */
    ContentRefInvalid = "OBJECT_STORAGE_CONTENT_REF_INVALID",
    /** A content-addressed object a reference names is not (yet) in the store. */
    ContentMissing = "OBJECT_STORAGE_CONTENT_MISSING",
    /** A content-addressed object read as a JSON document holds bytes that are not one. */
    ContentNotJson = "OBJECT_STORAGE_CONTENT_NOT_JSON",
}

/** Transport kinds of the object storage codes the app acts on. */
export const OBJECT_STORAGE_ERROR_KINDS: Record<ObjectStorageErrorCode, ErrorKind> = {
    [ObjectStorageErrorCode.Unavailable]: "unavailable",
    [ObjectStorageErrorCode.ContentMismatch]: "internal",
    [ObjectStorageErrorCode.ContentRefInvalid]: "internal",
    [ObjectStorageErrorCode.ContentMissing]: "unavailable",
    [ObjectStorageErrorCode.ContentNotJson]: "internal",
}

/** The one error class of the object storage integration. */
export class ObjectStorageError extends DomainError<ObjectStorageErrorCode> {}
