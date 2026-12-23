// split-core-rehearsal.mts - rehearses db/backfill/3-split-core.sql on made-up rows, in a THROW-AWAY local Postgres container only.
//
// usage (repo root): node scripts/integration/split-core-rehearsal.mts --container <name> --template <database>
//   container: a local container of the StarCi PostgreSQL image, superuser postgres; template: a database in it that holds the old tables, empty, and
//   on which all four migration chains and db/grants/after-bootstrap.sql have run. Every case works in its own copy of it, dropped afterwards.
import { spawn, spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { setTimeout as sleep } from "node:timers/promises"
import { parseArgs } from "node:util"

const { values } = parseArgs({ options: { container: { type: "string" }, template: { type: "string" } } })
const container = values.container ?? ""
const template = values.template ?? ""
if (!/^[\w.-]+$/u.test(container) || !/^\w+$/u.test(template)) throw new Error("--container and --template are required")

const COPY = `${template}_rehearsal`
const file = (name: string): string => readFileSync(new URL(`../../db/backfill/${name}`, import.meta.url), "utf8")
const SPLIT = file("3-split-core.sql")
const ROWS = file("made-up-rows.sql")

interface Answer {
    readonly ok: boolean
    readonly text: string
}

const psql = (database: string, input: string, args: ReadonlyArray<string> = []): Answer => {
    const run = spawnSync("docker", ["exec", "-i", container, "psql", "-U", "postgres", "-X", "-At", "-v", "ON_ERROR_STOP=1", "-d", database, ...args], {
        input,
        encoding: "utf8",
    })
    return { ok: run.status === 0, text: `${run.stdout}${run.stderr}`.trim() }
}
const must = (database: string, sql: string): string => {
    const answer = psql(database, sql, ["-q"])
    if (!answer.ok) throw new Error(answer.text)
    return answer.text
}
const ask = (sql: string): string => must(COPY, sql)
const split = (execute: boolean): Answer => psql(COPY, SPLIT, execute ? ["-v", "execute=1"] : [])

const failures: Array<string> = []
const check = (name: string, held: boolean, detail = ""): void => {
    process.stdout.write(`${held ? "pass" : "FAIL"}  ${name}${held ? "" : `: ${detail.slice(-600)}`}\n`)
    if (!held) failures.push(name)
}
const equal = (name: string, sql: string, expected: string): void => {
    const got = ask(sql)
    check(name, got === expected, `expected ${expected}, got ${got}`)
}
const refused = (name: string, change: string, code: string): void => {
    fresh()
    ask(change)
    const answer = split(true)
    check(name, !answer.ok && answer.text.includes(code), answer.text)
    equal(`${name}: nothing was written`, "select to_regclass('starci_backfill.split_core') is null", "t")
}
const drop = (): string => must("postgres", `drop database if exists ${COPY} with (force)`)
const fresh = (): void => {
    drop()
    must("postgres", `create database ${COPY} template ${template}`)
    must(COPY, ROWS)
}
const learner = (n: number): string => `md5('learner:${n}')::uuid`

try {
    fresh()
    const moved = [...SPLIT.matchAll(/^ {4}\('(\w+)', '(\w+)\.(\w+)'\)/gmu)].map((match) => match[1] ?? "")
    check("the file names 26 moves", moved.length === 26, String(moved.length))
    const unfilled = [...new Set(moved)].filter((table) => {
        const filled = ask(`select (select count(*) from jsonb_object_keys(jsonb_strip_nulls(jsonb_object_agg(k, v)))) from (select k, max(v) as v from public.${table} t, jsonb_each_text(to_jsonb(t)) as e (k, v) group by k) s`)
        const all = ask(`select count(*) from pg_attribute where attrelid = 'public.${table}'::regclass and attnum > 0 and not attisdropped`)
        return filled !== all
    })
    check("the made-up rows fill every column that moves", unfilled.length === 0, unfilled.join(", "))

    const dry = split(false)
    check("a dry run works and says so", dry.ok && dry.text.includes("dry run: rolled back"), dry.text)
    equal("a dry run writes nothing", "select (select count(*) from commerce.purchases) + (select count(*) from identity.profile_learners)", "0")

    const before = ask("select md5(string_agg(md5(to_jsonb(p)::text), '' order by id)) from public.purchases p")
    const done = split(true)
    check("the split commits", done.ok && done.text.includes("SPLIT_DONE"), done.text)
    equal("purchases, events and rights arrive", "select (select count(*) from commerce.purchases), (select count(*) from commerce.purchase_events), (select count(*) from commerce.entitlements)", "121|82|81")
    equal("the old purchases are unchanged", "select md5(string_agg(md5(to_jsonb(p)::text), '' order by id)) from public.purchases p", before)
    equal("the order code goes on from the old one", "select nextval('commerce.purchase_order_codes')", "5001")
    equal("commerce reads its rows as its own role", `set role commerce_app; select count(*), count(*) filter (where premium_until > now()) from commerce.entitlements`, "81|51")
    equal("learning sees the same Premium", `set role app_be; select count(*), count(*) filter (where premium_until > now()) from public.learner_entitlement_projections`, "81|51")
    equal("career sees the same Premium", `set role career_app; select count(*), count(*) filter (where premium_until > now()) from career.career_entitlement_projections`, "81|51")
    equal("a refunded learner has no Premium, and the refund is on record", `select (select premium_until > now() from career.career_entitlement_projections where learner_id = ${learner(79)}), (select count(*) from commerce.purchase_events e join commerce.purchases p using (purchase_id) where p.learner_id = ${learner(79)} and e.kind in ('payment-voided', 'premium-revoked'))`, "f|2")
    equal("the purchase of a deleted account keeps its text and its microseconds", `select plan, amount_vnd, created_at at time zone 'UTC', confirmed_at at time zone 'UTC' from commerce.purchases where learner_id = ${learner(201)}`, 'gói Trọn đời – ưu đãi "Tết"|2147483647|2026-09-30 17:00:00.123456|2026-10-01 04:59:59.999999')
    equal("NULLs stay NULL", `select num_nulls(display_name, avatar_key, avatar_content_type, avatar_size, avatar_updated_at, cv_slug, account_name) from identity.profile_learners where learner_id = ${learner(200)}`, "7")
    equal("a learner who never paid gets nothing", `select count(*) from public.learner_entitlement_projections where learner_id = ${learner(150)}`, "0")
    equal("identity reads profiles and sessions as its own role", "set role identity_app; select (select count(*) from identity.profile_learners), (select count(*) from identity.identity_refresh_tokens)", "200|150")
    equal("identity finds an account by email", "set role identity_app; select count(*) from public.be_auth_user_by_email('learner1@example.test')", "1")
    equal("career reads projects and signed items as its own role", "set role career_app; select (select count(*) from career.projects), (select count(*) from career.career_experience_items)", "40|30")
    equal("a payment already processed stays claimed in commerce", "set role commerce_app; select count(*) from commerce.inbox_claims where source = 'sepay'", "20")
    equal("career has the published lessons only", "select count(*), min(version) from career.lesson_catalog_projections", "12|v2")
    equal("practice evidence follows the rules of the service", `select solved_count, accepted_submissions, patterns -> 'arrays', patterns -> 'graph' ->> 'acceptedCount', last_submission_at at time zone 'UTC' from career.practice_summary_projections where learner_id = ${learner(1)}`,
        '2|2|{"titleEn": "Arrays", "titleVi": "Mảng", "language": "Python", "viewedCount": 1, "problemCount": 2, "acceptedCount": 2}|0|2026-12-05 00:00:00')
    equal("runs and internal errors are no evidence", "select count(*) from career.practice_summary_projections", "2")

    ask(`delete from career.projects where learner_id = ${learner(1)}; update identity.profile_learners set display_name = 'changed' where learner_id = ${learner(2)}`)
    const again = split(true)
    check("a second run is refused politely", again.ok && again.text.includes("SPLIT_ALREADY_DONE"), again.text)
    equal("a second run brings nothing back and overwrites nothing", `select (select count(*) from career.projects), (select display_name from identity.profile_learners where learner_id = ${learner(2)})`, "39|changed")

    refused("an unknown table stops it", "create table public.surprise (id integer)", "SPLIT_TABLE_UNKNOWN")
    refused("an extra old column stops it", "alter table public.purchases add column surprise text", "SPLIT_COLUMNS_DIFFER")
    refused("a changed type stops it", "alter table public.purchases alter column amount_vnd type bigint", "SPLIT_COLUMNS_DIFFER")
    refused("rows already in a target stop it", `insert into commerce.entitlements (learner_id, premium_until, updated_at) values (${learner(1)}, now(), now())`, "SPLIT_TARGET_NOT_EMPTY")
    const trigger = (body: string): string => `create function public.tamper() returns trigger language plpgsql as $t$ begin ${body} end $t$;
        create trigger tamper before insert on commerce.purchases for each row execute function public.tamper()`
    refused("a row lost on the way stops it", trigger("if new.amount_vnd = 100001 then return null; end if; return new;"), "SPLIT_MISMATCH")
    refused("a value changed on the way stops it", trigger("if new.amount_vnd = 100001 then new.amount_vnd := 1; end if; return new;"), "SPLIT_MISMATCH")

    // Broken off in the middle: the server ends the connection while projects are copied, long after the purchases were.
    fresh()
    ask(`create function public.slow() returns trigger language plpgsql as $t$ begin perform pg_sleep(60); return new; end $t$;
        create trigger slow before insert on career.projects for each statement execute function public.slow()`)
    const victim = spawn("docker", ["exec", "-i", container, "psql", "-U", "postgres", "-X", "-v", "execute=1", "-d", COPY], { stdio: ["pipe", "ignore", "ignore"] })
    const ended = new Promise<number | null>((resolve) => victim.on("close", resolve))
    victim.stdin.end(SPLIT)
    const kill = `select count(pg_terminate_backend(pid)) from pg_stat_activity where datname = '${COPY}' and wait_event = 'PgSleep'`
    let killed = "0"
    for (let tries = 0; tries < 60 && killed === "0"; tries += 1) {
        await sleep(500)
        killed = must("postgres", kill)
    }
    const code = await ended
    check("a split broken off half-way ends in an error", killed === "1" && code !== 0, `killed ${killed}, exit ${code}`)
    equal("and leaves nothing behind", "select (select count(*) from commerce.purchases), to_regclass('starci_backfill.split_core') is null", "0|t")
    ask("drop trigger slow on career.projects; drop function public.slow()")
    const resumed = split(true)
    check("started again, it finishes", resumed.ok && resumed.text.includes("SPLIT_DONE"), resumed.text)
    equal("with every purchase", "select count(*) from commerce.purchases", "121")
} finally {
    drop()
}
process.stdout.write(failures.length === 0 ? "all cases pass\n" : `${failures.length} case(s) failed\n`)
process.exitCode = failures.length === 0 ? 0 : 1
