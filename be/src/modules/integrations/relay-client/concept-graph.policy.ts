import { parse } from "yaml"
import { CONCEPT_GRAPH_SCHEMA, type ConceptGraph, type ConceptNode } from "./concept-graph.schema"

export { CONCEPT_GRAPH_SCHEMA_ID, type ConceptGraph, type ConceptNode } from "./concept-graph.schema"

/** What reading a graph file came to. */
export type ConceptGraphRead =
    | { readonly kind: "read"; readonly graph: ConceptGraph }
    | { readonly kind: "invalid"; readonly problem: string }

/** Reads the text of a concepts.yaml; never throws. */
export const conceptGraphOf = (text: string): ConceptGraphRead => {
    try {
        const checked = CONCEPT_GRAPH_SCHEMA.safeParse(parse(text))
        return checked.success
            ? { kind: "read", graph: checked.data }
            : {
                  kind: "invalid",
                  problem: checked.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
              }
    } catch (error) {
        return { kind: "invalid", problem: `not YAML: ${String(error).slice(0, 300)}` }
    }
}

/**
 * The concepts a lesson may name: its own concept and every concept it requires, transitively, in the graph's teaching order.
 */
export const allowedConceptsOf = (graph: ConceptGraph, conceptId: string): ReadonlyArray<ConceptNode> => {
    const byId = new Map(graph.nodes.map((node) => [node.id, node]))
    if (!byId.has(conceptId)) return []
    const seen = new Set<string>()
    const visit = (id: string): void => {
        if (seen.has(id)) return
        const node = byId.get(id)
        if (node === undefined) return
        seen.add(id)
        node.requires.forEach((required) => visit(required))
    }
    visit(conceptId)
    return graph.nodes.filter((node) => seen.has(node.id))
}

/** The allowed set as the editor's model reads it: each concept with the words it may use for it. */
export interface AllowedConcept {
    /** Stable identifier of the concept node, used to match prerequisites and lesson references. */
    readonly id: string
    /** The English name the learner is taught for the concept. */
    readonly term: string
    /** The Vietnamese name, or null when the concept has no Vietnamese translation. */
    readonly vi: string | null
    /** Alternative words the learner may use to refer to this concept. */
    readonly keywords: ReadonlyArray<string>
}

/** The allowed set in the shape `lesson_context` returns. */
export const allowedSetOf = (nodes: ReadonlyArray<ConceptNode>): ReadonlyArray<AllowedConcept> =>
    nodes.map((node) => ({ id: node.id, term: node.term, vi: node.vi ?? null, keywords: node.keywords }))

const QUOTE_CHARS = new Set(['"', "'", "`"])

const stripSurroundingQuotes = (value: string): string => {
    let start = 0
    let end = value.length
    while (start < end && QUOTE_CHARS.has(value.charAt(start))) start += 1
    while (end > start && QUOTE_CHARS.has(value.charAt(end - 1))) end -= 1
    return value.slice(start, end)
}

/** A term as it is compared: lowercase, single spaces, no surrounding quotes. */
const normalOf = (term: string): string =>
    stripSurroundingQuotes(term.trim()).replaceAll(/\s+/gu, " ").toLowerCase()

/** Result of `explainOf`: an explained concept with its details, or `not-yet` when the term is outside the allowed set. */
export type ExplainAnswer =
    | {
          readonly kind: "explained"
          readonly id: string
          readonly term: string
          readonly vi: string | null
          readonly oneLine: string
          readonly keywords: ReadonlyArray<string>
          readonly requires: ReadonlyArray<string>
          /** The keyword the question matched, when it matched a keyword rather than the concept itself. */
          readonly matchedKeyword: string | null
      }
    | { readonly kind: "not-yet"; readonly term: string }

/** The words a learner sees for a term outside the allowed set. */
export const NOT_YET: string = "chua hoc toi"

/** Explains a term from the allowed set: a concept by its id, its term or its Vietnamese name, or one of its keywords. */
export const explainOf = (allowed: ReadonlyArray<ConceptNode>, term: string): ExplainAnswer => {
    const wanted = normalOf(term)
    const own = allowed.find((node) => [node.id, node.term, node.vi ?? ""].some((word) => normalOf(word) === wanted))
    const viaKeyword =
        own === undefined
            ? allowed
                  .flatMap((node) => node.keywords.map((keyword) => ({ node, keyword })))
                  .find((pair) => normalOf(pair.keyword) === wanted)
            : undefined
    const node = own ?? viaKeyword?.node
    if (node === undefined) return { kind: "not-yet", term }
    const allowedIds = new Set(allowed.map((item) => item.id))
    return {
        kind: "explained",
        id: node.id,
        term: node.term,
        vi: node.vi ?? null,
        oneLine: node.oneLine,
        keywords: node.keywords,
        requires: node.requires.filter((id) => allowedIds.has(id)),
        matchedKeyword: viaKeyword?.keyword ?? null,
    }
}
