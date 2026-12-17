import { LESSON_ESSENCE_SECTION, type LessonOpenerAnswerView, type LessonView } from "@modules/domain/lesson"
import { McpError, McpErrorCode } from "./errors/mcp.error"
import { headingsOf, markdownChunksOf } from "./mcp-chunk.policy"
import type { Chunk } from "./mcp-embedding.policy"
import type { McpLesson, McpLessonSection, McpOpenerQuestion } from "./mcp.contracts"

/** The parts of an Essentials lesson. */
export const MCP_ESSENTIAL_PARTS = ["1-essential", "2-source", "3-scenarios", "4-apply", "5-patterns"] as const

/** One part of an Essentials lesson. */
export type McpEssentialPart = (typeof MCP_ESSENTIAL_PARTS)[number]

/** One readable document of a lesson: a section body, or a structured part written out as markdown. */
export interface McpDoc {
    /** The Essentials part it belongs to, or null (overview, a section of a lesson without the four parts). */
    readonly part: McpEssentialPart | null
    /** The path a search hit shows: `overview`, `section/<n>`, `opener/<id>`, `scenario/<id>`... */
    readonly path: string
    /** The title. */
    readonly title: string
    /** The markdown text. */
    readonly text: string
}

/** The few labels the structured documents carry. */
interface Labels {
    readonly question: string
    readonly choices: string
    readonly invariants: string
    readonly architecture: string
    readonly components: string
    readonly codeWalk: string
    readonly scenario: string
    readonly fault: string
    readonly command: string
    readonly guards: string
    readonly expected: string
    readonly invariant: string
    readonly challenge: string
    readonly brief: string
    readonly rubric: string
    readonly essence: string
    readonly why: string
    readonly none: string
    readonly overview: string
    readonly outcomes: string
}

const LABELS: Labels = {
    question: "Question",
    choices: "Choices",
    invariants: "Invariants",
    architecture: "Architecture",
    components: "Components",
    codeWalk: "Code walk",
    scenario: "Scenario",
    fault: "Injected fault",
    command: "Command",
    guards: "Guards that can be switched off",
    expected: "Expected result",
    invariant: "Invariant it checks",
    challenge: "Challenge",
    brief: "Brief",
    rubric: "Rubric",
    essence: "Essence questions",
    why: "Why it is written so",
    none: "none",
    overview: "Overview",
    outcomes: "Learning outcomes",
}

/** The part a section is read under: the Essence reading (`2-essence`) is the `2-source` part, the others are named after theirs. */
const partOf = (id: string): McpEssentialPart | null =>
    id === LESSON_ESSENCE_SECTION ? "2-source" : (MCP_ESSENTIAL_PARTS.find((part) => part === id) ?? null)

const letter = (index: number): string => String.fromCodePoint(65 + index)

interface ArchitectureComponentLike {
    readonly name: string
    readonly port: string | null
    readonly role: string | null
    readonly invariants: ReadonlyArray<string>
}

interface RubricCriterionLike {
    readonly criterion: string
    readonly points: number
    readonly isCritical: boolean
}

interface ChallengeChoiceLike {
    readonly label: string
}

interface ChallengeQuestionLike {
    readonly prompt: string
    readonly choices: ReadonlyArray<ChallengeChoiceLike>
}

const componentLineOf = (component: ArchitectureComponentLike): string => {
    const port = component.port === null ? "" : ` (${component.port})`
    const role = component.role === null ? "" : `: ${component.role}`
    return `- **${component.name}**${port}${role} [${component.invariants.join(", ")}]`
}

const rubricLineOf = (item: RubricCriterionLike): string => {
    const suffix = item.isCritical ? ", *" : ""
    return `- ${item.criterion} (${item.points}${suffix})`
}

const challengeQuestionBlockOf = (question: ChallengeQuestionLike): string => {
    const choices = question.choices.map((choice, index) => `${letter(index)}. ${choice.label}`).join("\n")
    return `${question.prompt}\n${choices}`
}

const essentialSourceDocsOf = (essential: NonNullable<LessonView["essential"]>): Array<McpDoc> => {
    const docs: Array<McpDoc> = []
    essential.opener.forEach((question) => {
        docs.push({
            part: "1-essential",
            path: `opener/${question.id}`,
            title: question.prompt,
            text: [
                `# ${LABELS.question}`,
                question.prompt,
                `## ${LABELS.choices}`,
                question.choices.map((choice, index) => `${letter(index)}. ${choice.label}`).join("\n"),
            ].join("\n\n"),
        })
    })
    if (essential.invariants.length > 0) {
        docs.push({
            part: "2-source",
            path: "invariants",
            title: LABELS.invariants,
            text: [
                `# ${LABELS.invariants}`,
                essential.invariants.map((rule) => `- **${rule.id}**: ${rule.text}`).join("\n"),
            ].join("\n\n"),
        })
    }
    if (essential.architecture !== null) {
        docs.push({
            part: "2-source",
            path: "architecture",
            title: LABELS.architecture,
            text: [
                `# ${LABELS.architecture}`,
                `\`\`\`mermaid\n${essential.architecture.diagram}\n\`\`\``,
                `## ${LABELS.components}`,
                essential.architecture.components.map((component) => componentLineOf(component)).join("\n"),
            ].join("\n\n"),
        })
    }
    essential.codeWalk.forEach((entry) => {
        docs.push({
            part: "2-source",
            path: `codewalk/${entry.id}`,
            title: entry.title,
            text: [
                `# ${entry.title}`,
                `${entry.file}:${entry.line} (${LABELS.invariant}: ${entry.invariant})`,
                `\`\`\`ts\n${entry.snippet}\n\`\`\``,
                entry.why === null ? "" : `## ${LABELS.why}\n\n${entry.why}`,
            ]
                .filter((part) => part !== "")
                .join("\n\n"),
        })
    })
    return docs
}

const essentialPracticeDocsOf = (essential: NonNullable<LessonView["essential"]>): Array<McpDoc> => {
    const docs: Array<McpDoc> = []
    essential.scenarios.forEach((scenario) => {
        docs.push({
            part: "3-scenarios",
            path: `scenario/${scenario.id}`,
            title: scenario.title,
            text: [
                `# ${LABELS.scenario}: ${scenario.title}`,
                `- ${LABELS.fault}: ${scenario.fault}`,
                `- ${LABELS.command}: \`${scenario.command}\``,
                `- ${LABELS.invariant}: ${scenario.invariant === "" ? LABELS.none : scenario.invariant}`,
                `- ${LABELS.guards}: ${scenario.guards.length === 0 ? LABELS.none : scenario.guards.join(", ")}`,
                scenario.expected === "" ? "" : `## ${LABELS.expected}\n\n${scenario.expected}`,
            ]
                .filter((part) => part !== "")
                .join("\n"),
        })
    })
    essential.challenges.forEach((challenge) => {
        const rubricLines = challenge.rubric.map((item) => rubricLineOf(item)).join("\n")
        const questionBlocks = challenge.questions.map((question) => challengeQuestionBlockOf(question)).join("\n\n")
        docs.push({
            part: "4-apply",
            path: `challenge/${challenge.id}`,
            title: challenge.title,
            text: [
                `# ${LABELS.challenge} ${challenge.level}: ${challenge.title}`,
                `## ${LABELS.brief}\n\n${challenge.brief}`,
                `## ${LABELS.rubric}\n\n${rubricLines}`,
                challenge.questions.length === 0 ? "" : `## ${LABELS.essence}\n\n${questionBlocks}`,
            ]
                .filter((part) => part !== "")
                .join("\n\n"),
        })
    })
    return docs
}

/**
 * The readable documents of a lesson view, in reading order: the overview, each readable section (`section/<n>`, the number the
 * outline and the resource use) and, for a lesson with the four parts, the opener questions, the invariants, the architecture,
 * the code walk, the scenarios and the challenges the view carries. A locked part has no document, so what is not in the view is
 * never embedded, searched or returned. The key of an opener question, a scenario hint and a hidden scenario are not in a view.
 */
export const lessonDocsOf = (view: LessonView): Array<McpDoc> => {
    const docs: Array<McpDoc> = []
    const outcomesList = view.learningOutcomes.map((outcome) => `- ${outcome.text}`).join("\n")
    const overview = [
        `# ${view.title}`,
        view.description,
        view.overview,
        view.learningOutcomes.length === 0 ? "" : `## ${LABELS.outcomes}\n\n${outcomesList}`,
    ]
        .filter((part) => part.trim() !== "")
        .join("\n\n")
    docs.push({ part: null, path: "overview", title: LABELS.overview, text: overview })
    view.sections.forEach((section, index) => {
        if (section.locked || section.body === null || section.body.trim() === "") return
        docs.push({
            part: view.essential === null ? null : partOf(section.id),
            path: `section/${index + 1}`,
            title: section.title,
            text: section.body,
        })
    })
    if (view.essential === null) return docs
    return [...docs, ...essentialSourceDocsOf(view.essential), ...essentialPracticeDocsOf(view.essential)]
}

const chunkTitleOf = (docTitle: string, chunkTitle: string | null | undefined): string => {
    if (chunkTitle === null || chunkTitle === undefined) return docTitle
    return chunkTitle.startsWith(docTitle) ? chunkTitle : `${docTitle} > ${chunkTitle}`
}

/** The chunks of a lesson's documents: markdown cut by heading, each titled by its document and heading trail. */
export const lessonChunksOf = (lessonId: string, docs: ReadonlyArray<McpDoc>): Array<Chunk> =>
    docs.flatMap((doc) =>
        markdownChunksOf(doc.path, doc.text).map((chunk): Chunk => {
            const title = chunkTitleOf(doc.title, chunk.title)
            return { ...chunk, title, context: `${lessonId}/${doc.path} · ${title}` }
        }),
    )

/**
 * The chunks of both readers' documents with their access class: a chunk whose document is also in the free reader's view is
 * `free`, every other chunk `premium`. `all` is the Premium reader's documents (everything), `open` the free reader's.
 */
export const lessonChunksWithAccessOf = (
    lessonId: string,
    all: ReadonlyArray<McpDoc>,
    open: ReadonlyArray<McpDoc>,
): Array<Chunk> => {
    const free = new Set(open.map((doc) => `${doc.path}\u0000${doc.text}`))
    return all.flatMap((doc) =>
        lessonChunksOf(lessonId, [doc]).map((chunk): Chunk => ({
            ...chunk,
            access: free.has(`${doc.path}\u0000${doc.text}`) ? "free" : "premium",
        })),
    )
}

/** What shapes a whole-lesson answer: the part asked for, the answers released and the scenarios the learner's run turned red. */
export interface McpLessonOptions {
    /** One part only, or null for every part the learner may read. */
    readonly part: McpEssentialPart | null
    /** The released answer key of the opener questions the learner submitted. */
    readonly answers: ReadonlyArray<LessonOpenerAnswerView>
    /** The ids of the scenarios whose newest run of the learner is red: only their hints are shown. */
    readonly redScenarios: ReadonlySet<string>
}

const sectionOf = (view: LessonView, index: number): McpLessonSection => {
    const section = view.sections[index]
    if (section === undefined) throw new McpError({ code: McpErrorCode.FileNotFound })
    return {
        n: index + 1,
        id: section.id,
        part: view.essential === null ? null : partOf(section.id),
        phase: section.phase,
        title: section.title,
        locked: section.locked,
        body: section.locked ? null : section.body,
        headings: section.locked || section.body === null ? [] : headingsOf(section.body),
    }
}

/**
 * The whole lesson the learner may read, from the lesson read's own view: every unlocked section in full, the opener with the key
 * of the questions the learner answered, the invariants, architecture, code walk, scenarios (a hint only after a red run) and
 * the challenges as the page shows them. A locked part carries no text, only its name in `lockedParts`.
 */
export const lessonOf = (view: LessonView, options: McpLessonOptions): McpLesson => {
    const essential = view.essential
    const wants = (...parts: ReadonlyArray<McpEssentialPart>): boolean =>
        options.part === null || parts.includes(options.part)
    const keyOf = new Map(options.answers.map((answer) => [answer.questionId, answer]))
    const opener = (wants("1-essential") ? (essential?.opener ?? []) : []).map((question): McpOpenerQuestion => {
        const key = keyOf.get(question.id)
        return {
            id: question.id,
            prompt: question.prompt,
            choices: question.choices.map((choice, index) => ({
                id: choice.id,
                label: choice.label,
                ...(key === undefined
                    ? {}
                    : {
                          isCorrect: key.choices[index]?.isCorrect === true,
                          explanation: key.choices[index]?.explanation ?? "",
                      }),
            })),
            sectionRef: question.sectionRef,
            scenarioId: question.scenarioId,
            answered: key !== undefined,
            answer: key === undefined ? null : { correctChoiceId: key.correctChoiceId, explanation: key.explanation },
        }
    })
    return {
        id: view.id,
        version: view.version,
        locale: view.locale,
        title: view.title,
        description: view.description,
        topic: view.topic.title,
        outcomes: view.learningOutcomes.map((outcome) => outcome.text),
        prerequisites: view.prerequisites.map((item) => item.text),
        references: view.references.map((reference) => ({
            label: reference.label,
            url: reference.url,
            citation: reference.citation,
        })),
        isPremium: view.isPremium,
        lockedParts: essential?.lockedParts ?? [],
        sections: view.sections
            .map((_, index) => sectionOf(view, index))
            .filter((section) => options.part === null || section.part === options.part),
        opener,
        invariants: wants("2-source", "3-scenarios") ? (essential?.invariants ?? []) : [],
        hiddenInvariants: wants("2-source", "3-scenarios") ? (essential?.hiddenInvariants ?? 0) : 0,
        architecture: wants("2-source") ? (essential?.architecture ?? null) : null,
        codeWalk: wants("2-source") ? (essential?.codeWalk ?? []) : [],
        scenarios: (wants("3-scenarios") ? (essential?.scenarios ?? []) : []).map((scenario) => ({
            id: scenario.id,
            title: scenario.title,
            fault: scenario.fault,
            command: scenario.command,
            expected: scenario.expected,
            invariant: scenario.invariant,
            guards: scenario.guards,
            hint: options.redScenarios.has(scenario.id) ? scenario.hint : null,
        })),
        challenges: (wants("4-apply") ? (essential?.challenges ?? []) : []).map((challenge) => ({
            id: challenge.id,
            level: challenge.level,
            title: challenge.title,
            brief: challenge.brief,
            rubric: challenge.rubric.map((item) => ({
                id: item.id,
                criterion: item.criterion,
                points: item.points,
                isCritical: item.isCritical,
            })),
            hiddenScenarios: challenge.hiddenScenarios,
            questions: challenge.questions.map((question) => ({
                id: question.id,
                prompt: question.prompt,
                choices: question.choices.map((choice) => ({ id: choice.id, label: choice.label })),
            })),
        })),
    }
}
