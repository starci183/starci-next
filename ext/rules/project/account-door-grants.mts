#!/usr/bin/env node
// ext/manifest.json check `account-door-grants` (doc ext/docs/checks/account-door-grants.md): every function `public.be_auth_*` that stands after the core
// migrations has its line `grant execute on function public.<name> to identity_app;` in db/grants, and every function a line of db/grants opens is made by a
// core migration. Migrations are read in file order, so a dropped or renamed function no longer counts. No arguments; exit 1 on any finding.
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

const MIGRATIONS = "db/migrations/core"
const GRANTS = "db/grants"
const DOOR = /^be_auth_/
const ROLE = "identity_app"

/** The SQL files of one folder in the order they run, each without its comments. */
const statementsOf = (folder: string): ReadonlyArray<{ readonly file: string; readonly sql: string }> => {
    const root = join(process.cwd(), folder)
    if (!existsSync(root)) return []
    return readdirSync(root)
        .filter((name) => name.endsWith(".sql"))
        .sort()
        .map((name) => ({
            file: `${folder}/${name}`,
            sql: readFileSync(join(root, name), "utf8")
                .replace(/\/\*[\s\S]*?\*\//g, " ")
                .replace(/--[^\n]*/g, " "),
        }))
}

const NAME = String.raw`(?:"?public"?\s*\.\s*)?"?([a-z_][a-z0-9_]*)"?`
const FUNCTION_CHANGE = new RegExp(
    [
        String.raw`\bcreate\s+(?:or\s+replace\s+)?function\s+${NAME}`,
        String.raw`\bdrop\s+function\s+(?:if\s+exists\s+)?${NAME}`,
        String.raw`\balter\s+function\s+${NAME}\s*(?:\([^)]*\))?\s*rename\s+to\s+"?([a-z_][a-z0-9_]*)"?`,
    ].join("|"),
    "gi",
)

/** The functions that stand once every core migration has run, with the file that made each. */
const standing = new Map<string, string>()
for (const { file, sql } of statementsOf(MIGRATIONS)) {
    for (const [, created, dropped, renamed, target] of sql.matchAll(FUNCTION_CHANGE)) {
        if (created !== undefined) standing.set(created.toLowerCase(), file)
        if (dropped !== undefined) standing.delete(dropped.toLowerCase())
        if (renamed !== undefined && target !== undefined) {
            standing.delete(renamed.toLowerCase())
            standing.set(target.toLowerCase(), file)
        }
    }
}

const GRANT = new RegExp(String.raw`\bgrant\s+execute\s+on\s+function\s+${NAME}\s*(?:\([^)]*\))?\s+to\s+([^;]+);`, "gi")

const findings: Array<string> = []
const opened = new Set<string>()
for (const { file, sql } of statementsOf(GRANTS)) {
    for (const [, name = "", roles = ""] of sql.matchAll(GRANT)) {
        const door = name.toLowerCase()
        if (!standing.has(door))
            findings.push(`${file}: opens public.${door}, which no migration of ${MIGRATIONS} makes`)
        if (roles.split(",").some((role) => role.trim().replaceAll('"', "").toLowerCase() === ROLE)) opened.add(door)
    }
}

const doors = [...standing].filter(([name]) => DOOR.test(name))
for (const [name, file] of doors) {
    if (opened.has(name)) continue
    findings.push(
        `${file}: makes public.${name}, but ${GRANTS} has no line "grant execute on function public.${name} to ${ROLE};"`,
    )
}
if (doors.length === 0) findings.push(`${MIGRATIONS}: makes no be_auth_* function, so there is nothing to compare`)

for (const finding of findings) console.log(`FAIL ${finding}`)
console.log(
    `account-door-grants: ${doors.length} account functions, ${opened.size} opened to ${ROLE}, ${findings.length} finding(s).`,
)
if (findings.length > 0) process.exit(1)
