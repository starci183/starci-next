import { OBJECT_STORAGE, type ObjectStorage } from "@starci/object-storage"
import { injector, type TypedParameterDecorator } from "@modules/platform/composition"
import type { ObjectStorageContent } from "./object-storage-content.contracts"

/** Token of the bucket of the app's objects. */
export const OBJECT_STORAGE_BUCKET: unique symbol = Symbol("integrations.object-storage.bucket")

/** Injects the object storage port of `@starci/object-storage`. Parameter type: ObjectStorage. */
export const InjectObjectStorage = (): TypedParameterDecorator<ObjectStorage> => injector<ObjectStorage>(OBJECT_STORAGE)

/** Token of the content-addressed objects of the app's bucket. */
export const OBJECT_STORAGE_CONTENT: unique symbol = Symbol("integrations.object-storage.content")

/** Injects the content-addressed objects of the app's bucket. Parameter type: ObjectStorageContent. */
export const InjectObjectStorageContent = (): TypedParameterDecorator<ObjectStorageContent> =>
    injector<ObjectStorageContent>(OBJECT_STORAGE_CONTENT)

/** Injects the bucket of the app's objects. Parameter type: string. */
export const InjectObjectStorageBucket = (): TypedParameterDecorator<string> => injector<string>(OBJECT_STORAGE_BUCKET)
