import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectEntityManagerOf } from "./database.decorators"

@Injectable()
/** Checks that the required primary database accepts and commits a transaction. */
export class DatabaseProbeService {
    /** Reaches the database and fails when its transaction cannot complete. */
    readonly probe: () => Promise<void>

    constructor(@InjectEntityManagerOf("core") entityManager: EntityManager) {
        this.probe = async () => {
            await entityManager.transaction(() => Promise.resolve(undefined))
        }
    }
}
