import { Test } from "@nestjs/testing"
import { DatabaseModule, type DatabaseConnectionOptions } from "@modules/platform/database"

/** Boots an app that holds exactly the named connections and closes it again; rejects with whatever its shutdown throws. */
export const bootAndCloseAppWith = async (connections: ReadonlyArray<DatabaseConnectionOptions>): Promise<void> => {
    const app = await Test.createTestingModule({
        imports: [DatabaseModule.register({ connections: [...connections], entities: [] })],
    }).compile()
    await app.init()
    await app.close()
}
