import type { CourseLessonRecord } from "./lesson"

/** The architecture of a lab as Mermaid text. */
export type CourseDiagram = {
    readonly source: string
}

/**
 * The words a drawing carries that the record does not: the node of the caller from outside and the frame that holds the lab.
 *
 * No node carries the learner file's name: the intro page is page 1, and under the REF rule pages 1 to 4 never name the lesson's term,
 * which a learner file such as `checkout.ts` does. The learner's service carries the Grammar's neutral "edit" mark instead (`class X edit`: an
 * accent frame and a pencil chip, no file name); a Grammar without the mark reads the class as nothing and draws the node plain.
 */
export type CourseDiagramWords = {
    /** The node that stands for whoever calls the first service from outside. */
    readonly entry: string
    /** The title of the frame every service, database and dependency of the lab stands in: where they run. */
    readonly frame: string
    /** The card of a service's own database: `Database rieng cua Order Service: chi service nay doc va ghi.` */
    readonly ownDb: (service: string) => string
}

/** A Mermaid node id made of the letters, digits and underscores of an id of the record. */
const idOf = (prefix: string, id: string): string => `${prefix}_${id.replaceAll(/\W/g, "_")}`

/** Text safe inside a double-quoted Mermaid label: no quote, bracket, brace, bar or angle bracket and one line. */
const textOf = (text: string): string =>
    text
        .replaceAll(/["[\](){}|<>\r\n]/g, " ")
        .replaceAll(/\s+/g, " ")
        .trim()

/** `orders` → `Order Service`: the service's id as a name, a trailing plural `s` dropped (owner 2026-11-28: nodes read as names). */
export const serviceNameOf = (id: string): string => {
    const stem = id.length > 4 && id.endsWith("s") ? id.slice(0, -1) : id
    return `${stem.charAt(0).toUpperCase()}${stem.slice(1)} Service`
}

/** The brand name of a technology by its icon name (`postgresql` → `PostgreSQL`); the icon itself for one not listed. */
export const TECH_NAMES: Readonly<Record<string, string>> = {
    express: "Express",
    nestjs: "NestJS",
    fastify: "Fastify",
    nodejs: "Node.js",
    postgresql: "PostgreSQL",
    mysql: "MySQL",
    mariadb: "MariaDB",
    mongodb: "MongoDB",
    redis: "Redis",
    rabbitmq: "RabbitMQ",
    kafka: "Kafka",
}

/** The name of a technology for a reader; empty for none. */
export const techNameOf = (icon: string | null | undefined): string =>
    icon === null || icon === undefined ? "" : (TECH_NAMES[icon] ?? icon)

/** The service that holds the learner's file: the one whose id is a folder of its path, else the first service. */
export const learnerServiceOf = (
    lesson: CourseLessonRecord,
): CourseLessonRecord["stack"]["services"][number] | undefined => {
    const folders = new Set(lesson.learnerFile.split("/"))
    return lesson.stack.services.find((each) => folders.has(each.id)) ?? lesson.stack.services[0]
}

/**
 * The icon names the Grammar's drawing may know, by the word a dependency's id or image carries. A name it does not know draws nothing, so a
 * dependency absent here stays a plain labelled node.
 */
const DEP_ICONS: ReadonlyArray<readonly [RegExp, string]> = [
    [/postgres/iu, "postgresql"],
    [/redis/iu, "redis"],
    [/rabbit/iu, "rabbitmq"],
    [/kafka/iu, "kafka"],
    [/mongo/iu, "mongodb"],
    [/maria/iu, "mariadb"],
    [/mysql/iu, "mysql"],
]

/** A dependency as the drawing reads it. */
type DepLike = { readonly id: string; readonly image: string; readonly icon?: string | null }

/** The icon name of a dependency: the one the record names, else the one its id or image suggests, or undefined when none is known. */
const depIconOf = (dep: DepLike): string | undefined => {
    if (dep.icon !== undefined && dep.icon !== null && dep.icon !== "") return dep.icon
    return DEP_ICONS.find(([pattern]) => pattern.test(dep.id) || pattern.test(dep.image))?.[1]
}

/** The icon name of the engine of a service's own database: the first database dependency the stack declares (a service's database is a schema of it). */
const dbIconOf = (lesson: CourseLessonRecord): string | undefined => {
    const engines = new Set(["postgresql", "mysql", "mariadb", "mongodb"])
    return lesson.stack.deps.map((dep) => depIconOf(dep)).find((icon) => icon !== undefined && engines.has(icon))
}

/** The icon name of a service: the one the record names, else Node.js for a Node runtime. */
const serviceIconOf = (
    lesson: CourseLessonRecord,
    service: CourseLessonRecord["stack"]["services"][number],
): string | undefined => {
    if (service.icon !== null && service.icon !== "") return service.icon
    return /node/iu.test(lesson.stack.runtime) ? "nodejs" : undefined
}

type CourseDiagramDetailRequestsItem = {
        readonly n: number
        readonly from: string
        readonly to: string
        readonly method: string
        readonly path: string
    }

/**
 * What the Architecture page adds to the drawing (lessons.md §7), all from the record: the real requests as the edges (`1 POST /charges`,
 * in place of the numbered roles of the intro), the tables each service's database holds (a second line under the database's name), and
 * the base names of the learner files on the second line of the service that holds each (`checkout.ts`). The intro (pages 1 to 4 under
 * the REF rule) passes none of them and draws as before.
 */
export type CourseDiagramDetail = {
    readonly requests?: ReadonlyArray<CourseDiagramDetailRequestsItem>
    /** Service id -> the tables of its own database. */
    readonly tables?: Readonly<Record<string, ReadonlyArray<string>>>
    /** Service id -> the base names of the learner files it holds; each such service also takes the "edit" mark. */
    readonly files?: Readonly<Record<string, ReadonlyArray<string>>>
}

/** A label of several lines: each line made safe, joined by the `<br>` the Grammar's drawing reads as a line break. */
const linesLabelOf = (lines: ReadonlyArray<string>): string =>
    lines
        .map((line) => textOf(line))
        .filter((line) => line !== "")
        .join("<br>")

/** The nodes and edges of one service: its box, its own database and the dependencies it uses. */
const linesOfService = (
    service: CourseLessonRecord["stack"]["services"][number],
    detail: CourseDiagramDetail = {},
    engine = "",
): ReadonlyArray<string> => {
    const node = idOf("s", service.id)
    // A name, then its port and the files the learner edits in it (owner 2026-11-28: "Order Service", never "orders :4001").
    const label = linesLabelOf([
        serviceNameOf(service.id),
        [`:${String(service.port)}`, ...(detail.files?.[service.id] ?? [])].join(" · "),
    ])
    const tables = (detail.tables?.[service.id] ?? []).join(", ")
    const dbLinesOf = (db: string): ReadonlyArray<string> => {
        const heading = engine === "" ? db : engine
        let secondary = `${db}: ${tables}`
        if (tables === "") secondary = engine === "" ? "" : db
        return [heading, secondary]
    }
    // The database by its engine, then which database and its tables: `PostgreSQL`, `orders: orders, checkout_steps`.
    const dbLines = service.db === null ? [] : dbLinesOf(service.db)
    const own = service.db === null ? [] : [`${idOf("d", service.db)}[("${linesLabelOf(dbLines)}")]`]
    const links = service.db === null ? [] : [`${node} -.- ${idOf("d", service.db)}`]
    const uses = service.uses.map((dep) => `${node} -.-> ${idOf("p", dep)}`)
    return [`${node}["${label}"]`, ...own, ...links, ...uses]
}

/** The longest words a call's pill takes from the callee's role before it keeps the number alone. */
const CALL_WORDS = 3

/**
 * The words of the caller's n-th call, numbered in the order the record lists the services (the order the learner's code calls them): the number,
 * then the first clause of the callee's role when it is three words or fewer (`Charge card` gives `1 charge card`), lower-cased the way a step reads
 * mid-sentence; a longer role leaves the number alone.
 */
export const callWordsOf = (index: number, role: string): string => {
    const clause = (role.split(/[.;,:(—–]/u)[0] ?? "").trim()
    const words = clause.split(/\s+/u).filter((word) => word !== "")
    if (words.length === 0 || words.length > CALL_WORDS) return String(index)
    const phrase = words.join(" ")
    return `${String(index)} ${phrase.charAt(0).toLocaleLowerCase("vi") + phrase.slice(1)}`
}

/** One `X@{ icon: "name" }` line per node whose technology is known: the drawing puts the logo before the node's words. */
const iconLinesOf = (lesson: CourseLessonRecord): ReadonlyArray<string> => {
    const dbIcon = dbIconOf(lesson)
    const lines: string[] = lesson.stack.host === "docker" ? [`frame@{ icon: "docker" }`] : []
    for (const service of lesson.stack.services) {
        const serviceIcon = serviceIconOf(lesson, service)
        if (serviceIcon !== undefined) lines.push(`${idOf("s", service.id)}@{ icon: "${serviceIcon}" }`)
        if (service.db !== null && dbIcon !== undefined) lines.push(`${idOf("d", service.db)}@{ icon: "${dbIcon}" }`)
    }
    const used = new Set(lesson.stack.services.flatMap((service) => service.uses))
    for (const dep of lesson.stack.deps.filter((each) => used.has(each.id))) {
        const icon = depIconOf(dep)
        if (icon !== undefined) lines.push(`${idOf("p", dep.id)}@{ icon: "${icon}" }`)
    }
    return lines
}

type RoleInRole = { readonly vi: string; readonly en?: string | null }

/** A role of the record in the reader's language: the English one for an English reader when the record has it. */
const roleIn = (role: RoleInRole, locale: string): string =>
    locale === "en" ? (role.en ?? role.vi) : role.vi

/**
 * One `click X call note() "…"` line per node (owner 2026-11-28: hover or press a node, a card says what it is): a service by its role in
 * the record, its own database as the store only that service reads and writes, a dependency by its role. The Grammar's drawing shows the
 * text in the node's card with the kind, technology, port and tables it reads from the node itself.
 */
const briefLinesOf = (lesson: CourseLessonRecord, locale: string, words: CourseDiagramWords): ReadonlyArray<string> => {
    const lines: string[] = []
    const used = new Set(lesson.stack.services.flatMap((service) => service.uses))
    for (const service of lesson.stack.services) {
        lines.push(`click ${idOf("s", service.id)} call note() "${textOf(roleIn(service.role, locale))}"`)
        if (service.db !== null) lines.push(`click ${idOf("d", service.db)} call note() "${textOf(words.ownDb(serviceNameOf(service.id)))}"`)
    }
    for (const dep of lesson.stack.deps.filter((each) => used.has(each.id)))
        lines.push(`click ${idOf("p", dep.id)} call note() "${textOf(roleIn(dep.role, locale))}"`)
    return lines
}

/** The `class X edit` lines: the service of the learner file, or every service holding a learner file when the detail names them. */
const editLinesOf = (
    caller: CourseLessonRecord["stack"]["services"][number] | undefined,
    detail: CourseDiagramDetail,
): ReadonlyArray<string> => {
    const holders = Object.keys(detail.files ?? {})
    let ids: ReadonlyArray<string> = []
    if (holders.length > 0) ids = holders
    else if (caller !== undefined) ids = [caller.id]
    return ids.map((id) => `    class ${idOf("s", id)} edit`)
}

/**
 * The architecture of the lab drawn from its record: whoever calls from outside reaches the service that holds the learner's file, that
 * service calls the others, each service stands over its own database and the dependencies it uses, and all of them stand in one frame
 * that says they run on the learner's machine (`stack.host: docker` gives the frame its logo). Each node names its technology with `X@{ icon: "express" }`, the name of the logo the Grammar
 * draws before its words; a name the Grammar has no logo for draws nothing, so the drawing reads the same without it. The service of the
 * learner's file is the one the outside caller reaches; its node carries no file name (see `CourseDiagramWords`) and no colour: the accent
 * is for the one primary command of a page.
 */
export const diagramOf = (
    lesson: CourseLessonRecord,
    words: CourseDiagramWords,
    locale = "vi",
    detail: CourseDiagramDetail = {},
): CourseDiagram => {
    const { services, deps } = lesson.stack
    const caller = learnerServiceOf(lesson)
    const inner: string[] = []
    const engine = techNameOf(dbIconOf(lesson))
    for (const service of services) {
        inner.push(...linesOfService(service, detail, engine))
    }
    const used = new Set(services.flatMap((service) => service.uses))
    for (const dep of deps.filter((each) => used.has(each.id))) {
        inner.push(`${idOf("p", dep.id)}(["${textOf(techNameOf(depIconOf(dep)) || dep.id)}"])`)
    }
    const known = new Set(services.map((service) => service.id))
    const requests = (detail.requests ?? []).filter((each) => known.has(each.from) && known.has(each.to))
    if (requests.length > 0) {
        // The Architecture page: each edge is the real request the learner file sends, numbered as the page's table numbers it.
        for (const each of requests) {
            const label = textOf(`${String(each.n)} ${each.method} ${each.path}`)
            inner.push(`${idOf("s", each.from)} -->|"${label}"| ${idOf("s", each.to)}`)
        }
    } else if (caller !== undefined) {
        // Each call numbered in the order the record lists the services, with the callee's role in a few words: the steps the learner's code takes.
        services
            .filter((service) => service.id !== caller.id)
            .forEach((service, index) => {
                const role = locale === "en" ? (service.role.en ?? service.role.vi) : service.role.vi
                inner.push(`${idOf("s", caller.id)} -->|"${textOf(callWordsOf(index + 1, role))}"| ${idOf("s", service.id)}`)
            })
    }
    const lines = [
        "flowchart LR",
        `    entry(["${textOf(words.entry)}"])`,
        `    subgraph frame["${textOf(words.frame)}"]`,
        ...inner.map((each) => `        ${each}`),
        "    end",
        ...(caller === undefined ? [] : [`    entry --> ${idOf("s", caller.id)}`]),
        ...iconLinesOf(lesson).map((each) => `    ${each}`),
        ...editLinesOf(caller, detail),
        ...briefLinesOf(lesson, locale, words).map((each) => `    ${each}`),
    ]
    return { source: lines.join("\n") }
}
