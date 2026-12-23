import { readFileSync } from "node:fs"
import { join } from "node:path"

const ROOT = join(__dirname, "../../../../..")
const DOORS = "be/src/modules/domain/identity/persistence/account-doors.port.ts"
const GRANTS = "db/grants/after-bootstrap.sql"

const namesIn = (file: string, pattern: RegExp): ReadonlyArray<string> => {
    const names = Array.from(readFileSync(join(ROOT, file), "utf8").matchAll(pattern), (match) => match[1] ?? "")
    return [...new Set(names)].sort((left, right) => left.localeCompare(right))
}

describe("the account doors of the identity login", () => {
    // identity_app has no right on the core schema but these grants: a function called without its line is refused at the first call.
    it("are granted one by one, each function the code calls and no other", () => {
        const called = namesIn(DOORS, /"public\.(be_auth_[a-z_]+)"/gu)
        expect(called).not.toEqual([])
        expect(namesIn(GRANTS, /^grant execute on function public\.(\w+) to identity_app;$/gmu)).toEqual(called)
    })
})
