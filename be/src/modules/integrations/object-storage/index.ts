export { OBJECT_STORAGE } from "@starci/object-storage"
export { parseObjectStorageConfig } from "./object-storage.config"
export { ObjectStorageModule } from "./object-storage.module"
export { ObjectStorageContentService } from "./object-storage-content.service"
export type { ObjectStorageContent, StoredContentRef } from "./object-storage-content.contracts"
export {
    InjectObjectStorage,
    InjectObjectStorageBucket,
    InjectObjectStorageContent,
    OBJECT_STORAGE_BUCKET,
    OBJECT_STORAGE_CONTENT,
} from "./object-storage.decorators"
export { OBJECT_STORAGE_ERROR_KINDS, ObjectStorageErrorCode } from "./errors/object-storage.error"
export type { ObjectStorage } from "@starci/object-storage"
