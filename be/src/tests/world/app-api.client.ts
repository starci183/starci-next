import { TestWorldError, TestWorldErrorCode, type TestApi } from "@starci/test-world"

/** A booted app of a world, as far as its HTTP doors. */
export interface AppHandle {
    readonly api: TestApi
}

/** The doors of a booted app; an app the world did not boot is refused by name. */
export const appApiOf = (app: AppHandle | undefined, name: string): TestApi => {
    if (app === undefined)
        throw new TestWorldError({
            code: TestWorldErrorCode.NotDeclared,
            params: { detail: `the world boots no ${name} app` },
        })
    return app.api
}
