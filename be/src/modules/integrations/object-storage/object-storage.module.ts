import {
    ObjectStorageModule as StorageModule,
    type ObjectStorageOptions as StorageSettings,
} from "@starci/object-storage"
import { Module, type DynamicModule } from "@nestjs/common"
import { CLOCK, type Clock } from "@modules/platform/clock"
import { OBJECT_STORAGE_BUCKET, OBJECT_STORAGE_CONTENT } from "./object-storage.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./object-storage.module-definition"
import { ObjectStorageBucketService } from "./object-storage-bucket.service"
import { ObjectStorageContentService } from "./object-storage-content.service"

@Module({})
/** Composes `@starci/object-storage` with the app's typed settings and clock, and provides the bucket of the app's objects and its content-addressed store. */
export class ObjectStorageModule extends ConfigurableModuleClass {
    /** Registers the capability once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const { bucket, isGlobal, ...settings } = options
        const base = super.register(options)
        const storage = StorageModule.registerAsync({
            inject: [CLOCK],
            useFactory: (clock: Clock): StorageSettings => ({ ...settings, clock }),
        })
        return {
            ...base,
            imports: [...(base.imports ?? []), storage],
            providers: [
                ...(base.providers ?? []),
                { provide: OBJECT_STORAGE_BUCKET, useValue: bucket },
                ObjectStorageBucketService,
                ObjectStorageContentService,
                { provide: OBJECT_STORAGE_CONTENT, useExisting: ObjectStorageContentService },
            ],
            exports: [...(base.exports ?? []), storage, OBJECT_STORAGE_BUCKET, OBJECT_STORAGE_CONTENT],
            global: isGlobal === true,
        }
    }
}
