import type { CourseCasesView, CourseCaseTraceView, CourseLessonView, CourseLocale } from "@modules/domain/course"
import type { McpLab, McpLabCase, McpLabFix, McpLabSection } from "./mcp-lab.contracts"
import type { McpInvariant, McpRun, McpScenario } from "./mcp.contracts"

/** The most characters of failure text one run shows. */
const RUN_LOG_MAX = 4000

/** A text of the lab in both languages, English null when the record carries none. */
interface LabText {
    readonly vi: string
    readonly en: string | null
}

/** One case of the lesson view, happy or unhappy. */
type LabCaseSpec = CourseLessonView["happy"][number]
/** One case state of the cases view. */
type LabCaseState = CourseCasesView["cases"][number]

/** The command that runs a case; the learner types it in the folder `lab start` made. */
export const labCaseCommandOf = (caseId: string): string => `starci-relay case run ${caseId}`

const textIn = (locale: CourseLocale, text: LabText): string => (locale === "en" ? (text.en ?? text.vi) : text.vi)

const optionalTextIn = (locale: CourseLocale, text: LabText | null): string | null =>
    text === null ? null : textIn(locale, text)

const chaosTextOf = (chaos: LabCaseSpec["chaos"]): string => chaos.map(({ key, value }) => `${key}=${value}`).join(", ")

const fixOf = (spec: LabCaseSpec): McpLabFix | null => {
    const after = spec.beforeAfter?.after ?? null
    if (after === null) return null
    return {
        steps: after.steps,
        result: after.result,
        gain: after.gain,
        fix: spec.beforeAfter?.fix ?? null,
        idea: spec.beforeAfter?.idea ?? null,
    }
}

const caseOf = (
    kind: McpLabCase["kind"],
    spec: LabCaseSpec,
    state: LabCaseState | undefined,
    locale: CourseLocale,
): McpLabCase => {
    const before = spec.beforeAfter?.before
    return {
        id: spec.id,
        kind,
        title: textIn(locale, spec.title),
        status: state?.status ?? "locked",
        situation: optionalTextIn(locale, spec.situation),
        question: optionalTextIn(locale, spec.question),
        chaos: spec.chaos.map(({ key, value }) => ({ key, value })),
        invariants: spec.invariants,
        command: labCaseCommandOf(spec.id),
        hints: spec.hints.flatMap(({ level, text, unlocked }) => (unlocked && text !== null ? [{ level, text }] : [])),
        before: before === undefined ? null : { steps: before.steps, result: before.result, damage: before.damage },
        after: fixOf(spec),
    }
}

const listOf = (items: ReadonlyArray<string>): string => items.map((item) => `- ${item}`).join("\n")

const blockOf = (label: string, text: string | null): string =>
    text === null || text === "" ? "" : `## ${label}\n${text}`

const pageOf = (title: string, blocks: ReadonlyArray<string>): string =>
    [`# ${title}`, ...blocks.filter((block) => block !== "")].join("\n\n")

const openingOf = (view: CourseLessonView, title: string, locale: CourseLocale): string => {
    const { hook } = view
    return pageOf(title, [
        ...(hook === null
            ? []
            : [
                  textIn(locale, hook.scene),
                  blockOf("Question", textIn(locale, hook.question)),
                  textIn(locale, hook.stuck),
                  optionalTextIn(locale, hook.pushback) ?? "",
                  textIn(locale, hook.promise),
              ]),
        blockOf("Learning outcomes", listOf(view.outcomes.map((outcome) => textIn(locale, outcome.can)))),
        blockOf("Terms", listOf(view.terms.map((term) => `**${term.term}**: ${textIn(locale, term.note)}`))),
    ])
}

const architectureOf = (view: CourseLessonView, locale: CourseLocale): string => {
    const { architecture } = view
    const services = view.stack.services.map(
        (service) => `**${service.id}** (${service.port}): ${textIn(locale, service.role)}`,
    )
    return pageOf("Architecture", [
        blockOf("Services", listOf(services)),
        blockOf("File to edit", view.learnerFile),
        ...(architecture === null
            ? []
            : [
                  blockOf("Flow", listOf(architecture.flow.map((step) => textIn(locale, step.text)))),
                  blockOf(
                      "Requests",
                      listOf(
                          architecture.requests.map(
                              (request) =>
                                  `${request.n}. ${request.from} -> ${request.to} ${request.method} ${request.path}: ${textIn(locale, request.does)}`,
                          ),
                      ),
                  ),
                  blockOf("Why the plain approach is not enough", textIn(locale, architecture.why)),
              ]),
    ])
}

const casePageOf = (item: McpLabCase): string =>
    pageOf(item.title, [
        item.situation ?? "",
        blockOf("Question", item.question),
        blockOf("Switches", item.chaos.map(({ key, value }) => `${key}=${value}`).join(", ")),
        blockOf("Invariants", listOf(item.invariants)),
        blockOf("Command", item.command),
        ...(item.before === null
            ? []
            : [
                  blockOf(
                      "Before the fix",
                      [listOf(item.before.steps), item.before.result, item.before.damage].join("\n\n"),
                  ),
              ]),
        ...(item.after === null
            ? []
            : [
                  blockOf(
                      "After the fix",
                      [listOf(item.after.steps), item.after.result, item.after.gain, item.after.fix, item.after.idea]
                          .filter((text) => text !== null)
                          .join("\n\n"),
                  ),
              ]),
        blockOf("Hints opened", listOf(item.hints.map((hint) => `${hint.level}: ${hint.text}`))),
    ])

/** The pages that name the concept; the view holds them back until every unhappy case was green once. */
const namingPagesOf = (view: CourseLessonView, locale: CourseLocale): Array<Omit<McpLabSection, "n">> => [
    ...(view.recall === null
        ? []
        : [
              {
                  id: "recall",
                  title: textIn(locale, view.recall.title),
                  body: pageOf(
                      textIn(locale, view.recall.title),
                      view.recall.paragraphs.map((paragraph) => textIn(locale, paragraph)),
                  ),
              },
          ]),
    ...(view.closing === null
        ? []
        : [
              {
                  id: "closing",
                  title: "Closing",
                  body: pageOf("Closing", [textIn(locale, view.closing.answer), textIn(locale, view.closing.beyond)]),
              },
          ]),
]

/**
 * The lab as the learner's AI reads it, named field by field from the view the lesson page draws for this learner. What the view holds
 * back stays back (a closed hint, the fix of an unrevealed case, the naming pages), and what the view carries for the page alone is not
 * copied: the concept, what a case teaches, the grading matrix, the framework map, the references, the audit and the code excerpt.
 */
export const labOf = (view: CourseLessonView, state: CourseCasesView, locale: CourseLocale): McpLab => {
    const states = new Map(state.cases.map((each) => [each.caseId, each]))
    const title = optionalTextIn(locale, view.hook?.title ?? null) ?? view.lessonId
    const invariants = view.invariants.map((invariant) => ({ id: invariant.id, text: textIn(locale, invariant) }))
    const cases = [
        ...view.happy.map((spec) => caseOf("happy", spec, states.get(spec.id), locale)),
        ...view.unhappy.map((spec) => caseOf("unhappy", spec, states.get(spec.id), locale)),
    ]
    const pages = [
        { id: "opening", title, body: openingOf(view, title, locale) },
        { id: "architecture", title: "Architecture", body: architectureOf(view, locale) },
        {
            id: "invariants",
            title: "Invariants",
            body: pageOf("Invariants", [
                listOf(invariants.map((invariant) => `**${invariant.id}**: ${invariant.text}`)),
            ]),
        },
        ...cases.map((item) => ({ id: `case-${item.id}`, title: item.title, body: casePageOf(item) })),
        ...namingPagesOf(view, locale),
    ]
    return {
        id: view.lessonId,
        version: view.version,
        locale,
        title,
        description: view.hook === null ? "" : textIn(locale, view.hook.question),
        outcomes: view.outcomes.map((outcome) => textIn(locale, outcome.can)),
        learnerFile: view.learnerFile,
        services: view.stack.services.map((service) => ({
            id: service.id,
            port: service.port,
            db: service.db,
            role: textIn(locale, service.role),
        })),
        invariants,
        currentCaseId: state.currentCaseId,
        cases,
        sections: pages.map((page, index) => ({ n: index + 1, ...page })),
    }
}

/** The cases of the lab in the shape `list_scenarios` answers. */
export const labScenariosOf = (view: CourseLessonView): Array<McpScenario> =>
    [...view.happy, ...view.unhappy].map((spec) => ({
        id: spec.id,
        title: spec.title.vi,
        fault: chaosTextOf(spec.chaos),
        invariant: spec.invariants[0] ?? null,
        guards: [],
        command: labCaseCommandOf(spec.id),
    }))

/** The invariants of the lab, which the lesson page shows from the start; where the code keeps them is for the learner to find. */
export const labInvariantsOf = (view: CourseLessonView): Array<McpInvariant> =>
    view.invariants.map(({ id, vi }) => ({ id, name: id, statement: vi, where: null }))

/** The cases whose newest run is not green: the ones whose timeline tells why. */
export const labFailedCaseIdsOf = (state: CourseCasesView): Array<string> =>
    state.cases.flatMap((each) => ((each.lastRun?.failed ?? null) === null ? [] : [each.caseId]))

const passedOf = (each: LabCaseState): boolean | null => {
    if (each.status === "green") return true
    const hasFailed = each.status === "red" || each.status === "error" || (each.lastRun?.failed ?? null) !== null
    return hasFailed ? false : null
}

const logOf = (each: LabCaseState, trace: CourseCaseTraceView | undefined): string | null => {
    const failed = each.lastRun?.failed ?? null
    if (failed === null) return null
    const timeline = trace !== undefined && trace.ranAt === each.lastRun?.ranAt ? trace.events : []
    return [
        failed.message,
        ...(failed.invariants.length === 0 ? [] : [`invariants: ${failed.invariants.join(", ")}`]),
        ...(failed.expected === null ? [] : [`expected: ${failed.expected}`]),
        ...(failed.actual === null ? [] : [`actual: ${failed.actual}`]),
        ...timeline.map(
            (event) =>
                `+${event.atMs}ms ${event.service} ${event.kind}: ${event.text}${event.failed ? " (failed)" : ""}`,
        ),
    ]
        .join("\n")
        .slice(0, RUN_LOG_MAX)
}

/** The newest run of every case the learner ran, newest first, with why a red one failed and its timeline when it belongs to that run. */
export const labRunsOf = (state: CourseCasesView, traces: ReadonlyArray<CourseCaseTraceView>): Array<McpRun> =>
    state.cases
        .flatMap((each) =>
            each.lastRun === null
                ? []
                : [
                      {
                          runId: `${each.caseId}@${each.lastRun.ranAt}`,
                          scenario: each.caseId,
                          passed: passedOf(each),
                          exitCode: null,
                          commit: each.lastRun.learnerCommit,
                          at: each.lastRun.ranAt,
                          log: logOf(
                              each,
                              traces.find((trace) => trace.caseId === each.caseId),
                          ),
                      },
                  ],
        )
        .sort((left, right) => right.at.localeCompare(left.at))
