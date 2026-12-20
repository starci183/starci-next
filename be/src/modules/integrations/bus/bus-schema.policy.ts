import { isRecord } from "@modules/platform/primitives"

/**
 * The schema of the database a transaction manager runs on (its connection's `options.schema`), else the store's own: a
 * transactional outbox row and an inbox claim are written in the database of the transaction that writes them, so a process
 * holding several databases (the cli) never writes one database's event into another's outbox.
 */
export const outboxSchemaOf = (manager: unknown, fallback: string): string => {
    const connection: unknown = isRecord(manager) ? manager["connection"] : undefined
    const options: unknown = isRecord(connection) ? connection["options"] : undefined
    const schema: unknown = isRecord(options) ? options["schema"] : undefined
    return typeof schema === "string" && schema.length > 0 ? schema : fallback
}
