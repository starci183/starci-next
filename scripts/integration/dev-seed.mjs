// The dev/app data door. The stack supplies one schema-checked document and its restricted app connection.
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { isIPv4 } from "node:net"
import { isDeepStrictEqual } from "node:util"
import pg from "pg"

const require = createRequire(import.meta.url)
const operations = {
    "primary-notes": [
        ["notes", `insert into public.notes (id, body, created_at)
            select id, body, created_at from jsonb_populate_recordset(null::public.notes, $1::jsonb)
            on conflict (id) do nothing`],
    ],
    "primary-lessons": [
        ["lesson_versions", `insert into public.lesson_versions
            (lesson_id, version, content_hash, status, category, lesson_group, topic, source_key, difficulty,
             minutes_read, implementation, sort_index, titles, descriptions, source_hashes, content, imported_at)
            select lesson_id, version, content_hash, status, category, lesson_group, topic, source_key, difficulty,
                minutes_read, implementation, sort_index, titles, descriptions, source_hashes, content, imported_at
            from jsonb_populate_recordset(null::public.lesson_versions, $1::jsonb)
            on conflict do nothing`],
        ["lesson_versions", `update public.lesson_versions as t set source_key = s.source_key
            from jsonb_populate_recordset(null::public.lesson_versions, $1::jsonb) s
            where t.lesson_id = s.lesson_id and t.version = s.version and t.source_key is distinct from s.source_key`],
        ["lesson_topics", `insert into public.lesson_topics
            (topic, title, source_note, description, prerequisites, related, path, ref, imported_at)
            select topic, title, source_note, description, prerequisites, related, path, ref, imported_at
            from jsonb_populate_recordset(null::public.lesson_topics, $1::jsonb)
            on conflict (topic) do update set title = excluded.title, source_note = excluded.source_note,
                description = excluded.description, prerequisites = excluded.prerequisites, related = excluded.related,
                path = excluded.path, ref = excluded.ref, imported_at = excluded.imported_at`],
    ],
    "primary-review": [
        ["review_deck_versions", `insert into public.review_deck_versions
            (deck_id, version, content_hash, source_hashes, imported_at)
            select deck_id, version, content_hash, source_hashes, now()
            from jsonb_populate_recordset(null::public.review_deck_versions, $1::jsonb)
            on conflict (deck_id, version) do nothing`],
        ["review_cards", `insert into public.review_cards (item_id, version, deck_id, sort_index, level, langs, front, back)
            select item_id, version, deck_id, sort_index, level, langs, front, back
            from jsonb_populate_recordset(null::public.review_cards, $1::jsonb)
            on conflict (item_id, version) do nothing`],
        ["review_decks", `insert into public.review_decks
            (deck_id, course, sort_index, live_version, difficulty, titles, descriptions, module_refs, tracks, card_count, updated_at)
            select deck_id, course, sort_index, live_version, difficulty, titles, descriptions, module_refs, tracks, card_count, now()
            from jsonb_populate_recordset(null::public.review_decks, $1::jsonb)
            on conflict (deck_id) do nothing`],
    ],
}

async function apply() {
    process.stdin.setEncoding("utf8")
    let input = ""
    for await (const chunk of process.stdin) input += chunk
    const { env, scope, kind, entry, documents } = JSON.parse(input)
    if (env !== "dev/app" || scope !== env || kind !== "data" || typeof entry !== "string" ||
        !Object.hasOwn(operations, entry) || documents?.length !== 1) throw new Error("Invalid dev seed request")
    const [{ path, document }] = documents
    const source = new URL(`../../.starcistacks/dev/app/seeds/data/${entry}.json`, import.meta.url)
    if (path !== `data/${entry}.json` || !isDeepStrictEqual(document, JSON.parse(readFileSync(source, "utf8")))) {
        throw new Error("The request differs from the reviewed fixture")
    }
    if (process.env.NODE_ENV !== "development" || !process.env.STACK_PORT_DB || !process.env.CORE_DB_URL_FILE) {
        throw new Error("Missing dev stack environment")
    }
    const { EnvSource } = require("../../be/dist/src/modules/platform/config/env-source.config.js")
    const role = require("../../hfs.json").databases.core.roles.app
    const link = EnvSource.fromProcess().secret("CORE_DB_URL").reveal()
    const url = new URL(link)
    if (url.protocol !== "postgresql:" || !isIPv4(url.hostname) || !url.hostname.startsWith("127.") ||
        url.port !== process.env.STACK_PORT_DB || url.username !== role || url.search || url.hash) {
        throw new Error("Unexpected dev database target")
    }
    const client = new pg.Client({ connectionString: link, connectionTimeoutMillis: 8000 })
    try {
        await client.connect()
        await client.query("begin")
        const { rows } = await client.query("select current_user as usr, session_user as login")
        if (rows[0]?.usr !== role || rows[0]?.login !== role) throw new Error("Unexpected database role")
        let writes = 0
        for (const [table, statement] of operations[entry]) {
            const result = await client.query("select row_security_active($1::regclass) as restricted", [`public.${table}`])
            if (!result.rows[0]?.restricted) throw new Error("Row security is inactive")
            const { rowCount } = await client.query(statement, [JSON.stringify(document[table])])
            writes += rowCount
        }
        await client.query("commit")
        console.log(writes ? "applied" : "unchanged")
    } finally {
        // Closing an uncommitted connection discards the entire entry.
        await client.end()
    }
}

apply().catch((error) => {
    const code = /^[A-Z0-9]{5}$/.test(error.code ?? "") ? error.code : "REFUSED"
    console.error("ERROR dev seed", code)
    process.exitCode = 1
})
