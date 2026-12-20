import { lockedLessonEssentialPartsOf, type LessonEssentialPart } from "./lesson-essential-part.policy"
import {
    challengeActivityId,
    challengeWrittenActivityId,
    choiceOptionId,
    openerActivityId,
    readingCheckActivityId,
    type LessonArchitecture,
    type LessonBugPack,
    type LessonChallenge,
    type LessonCodeWalkEntry,
    type LessonEssential,
    type LessonOpenerQuestion,
    type LessonOpenerStory,
    type LessonReading,
    type LessonScenario,
} from "./lesson-essential.contracts"
import type { LessonPattern } from "./lesson-pattern.contracts"
import type {
    LessonArchitectureView,
    LessonBugPackView,
    LessonChallengeView,
    LessonCodeWalkView,
    LessonEssentialView,
    LessonOpenerStoryView,
    LessonPatternView,
    LessonQuestionView,
    LessonReadingView,
    LessonScenarioView,
} from "./lesson-essential-view.contracts"

/** The GitHub address of a Pattern folder (the default branch), or null without a repository. */
const patternUrlOf = (pattern: LessonPattern): string | null => {
    if (pattern.repo === "") return null
    const base = `https://github.com/${pattern.repo}`
    return pattern.path === "" ? base : `${base}/tree/HEAD/${pattern.path}`
}

/** A Pattern stack for the page, field by field. */
const toPatternView = (pattern: LessonPattern): LessonPatternView => ({
    stack: pattern.stack,
    status: pattern.status,
    repo: pattern.repo,
    path: pattern.path,
    url: patternUrlOf(pattern),
    where: pattern.where,
    howFar: pattern.howFar,
    whenDown: pattern.whenDown,
    files: pattern.files.map((file) => ({ path: file.path, note: file.note })),
    snippet:
        pattern.snippet === null
            ? null
            : { lang: pattern.snippet.lang, file: pattern.snippet.file, code: pattern.snippet.code },
})

/** A question for the learner, field by field: the right index, the explanations and the insight are never copied. */
const toQuestionView = (
    question: LessonOpenerQuestion,
    activityId: string,
    writtenActivityId: string | null = null,
): LessonQuestionView => ({
    id: question.id,
    activityId,
    prompt: question.prompt,
    choices: question.choices.map((label, index) => ({ id: choiceOptionId(index), label })),
    sectionId: question.sectionId ?? null,
    sectionRef: question.sectionRef ?? null,
    scenarioId: question.scenarioId ?? null,
    event: question.event === undefined ? null : { at: question.event.at, text: question.event.text },
    title: question.title ?? null,
    symptom: question.symptom ?? null,
    illustration:
        question.illustration === undefined ? null : { key: question.illustration.key, alt: question.illustration.alt },
    probe: question.probe ?? null,
    contextDiagram: question.contextDiagram ?? null,
    contextCaption: question.contextCaption ?? null,
    steps: [...(question.steps ?? [])],
    condition: question.condition ?? null,
    technical: question.technical ?? null,
    writtenActivityId,
})

const toStoryView = (story: LessonOpenerStory | null | undefined, open: boolean): LessonOpenerStoryView | null => {
    if (!open || story === undefined || story === null) return null
    return {
        title: story.title,
        body: story.body,
        hook: story.hook ?? null,
        closing: story.closing === undefined ? null : { body: story.closing.body, question: story.closing.question },
        company: story.company ?? "",
        facts: [...(story.facts ?? [])],
        system:
            story.system === undefined
                ? null
                : {
                      diagram: story.system.diagram,
                      caption: story.system.caption,
                      legend: (story.system.legend ?? []).map((item) => ({ tone: item.tone, label: item.label })),
                  },
        glossary: (story.glossary ?? []).map((entry) => ({
            term: entry.term,
            definition: entry.definition,
            more: entry.more ?? null,
        })),
        illustration:
            story.illustration === undefined ? null : { key: story.illustration.key, alt: story.illustration.alt },
    }
}

const toArchitectureView = (
    architecture: LessonArchitecture | null,
    open: boolean,
): LessonArchitectureView | null => {
    if (!open || architecture === null) return null
    return {
        diagram: architecture.diagram,
        components: architecture.components.map((component) => ({
            name: component.name,
            port: component.port ?? null,
            role: component.role ?? null,
            invariants: [...component.invariants],
        })),
    }
}

const toCodeWalkViews = (entries: ReadonlyArray<LessonCodeWalkEntry>, open: boolean): ReadonlyArray<LessonCodeWalkView> =>
    open
        ? entries.map((entry) => ({
              id: entry.id,
              title: entry.title,
              invariant: entry.invariant,
              file: entry.file,
              line: entry.line,
              snippet: entry.snippet,
              why: entry.why ?? null,
          }))
        : []

const toScenarioViews = (
    scenarios: ReadonlyArray<LessonScenario>,
    open: boolean,
): ReadonlyArray<LessonScenarioView> =>
    open
        ? scenarios.map((scenario) => ({
              id: scenario.id,
              title: scenario.title,
              fault: scenario.fault,
              command: scenario.command,
              expected: scenario.expected,
              invariant: scenario.invariant,
              guards: scenario.guards.map((guard) => guard.name),
              hint: scenario.hint ?? null,
              isHintLocked: false,
          }))
        : []

const toChallengeViews = (
    challenges: ReadonlyArray<LessonChallenge>,
    open: boolean,
): ReadonlyArray<LessonChallengeView> =>
    open
        ? challenges.map((challenge) => ({
              id: challenge.id,
              level: challenge.level,
              title: challenge.title,
              brief: challenge.brief,
              rubric: challenge.rubric.map((criterion) => ({
                  id: criterion.id,
                  criterion: criterion.criterion,
                  points: criterion.points,
                  isCritical: criterion.isCritical === true,
              })),
              hiddenScenarios: challenge.hidden?.length ?? challenge.hiddenScenarios ?? 0,
              questions: (challenge.questions ?? []).map((question) =>
                  toQuestionView(
                      question,
                      challengeActivityId(challenge.id, question.id),
                      question.writtenRequired === true ? challengeWrittenActivityId(challenge.id, question.id) : null,
                  ),
              ),
              writtenRequired: challenge.writtenRequired === true,
          }))
        : []

const toBugPackView = (bugs: LessonBugPack | null | undefined, open: boolean): LessonBugPackView | null => {
    if (!open || bugs === undefined || bugs === null) return null
    return {
        tests: bugs.tests.map((test) => ({
            id: test.id,
            title: test.title,
            essence: test.essence,
            command: test.command,
            expected: test.expected,
            received: test.received,
            hintCount: test.hints.length,
            isFinal: test.isFinal,
        })),
    }
}

const toReadingView = (reading: LessonReading | null | undefined, open: boolean): LessonReadingView | null => {
    if (!open || reading === undefined || reading === null) return null
    return {
        glossary: reading.glossary.map((entry) => ({
            id: entry.id,
            term: entry.term,
            definition: entry.definition,
        })),
        checks: reading.checks.map((check) => ({
            ...toQuestionView(check, readingCheckActivityId(check.id)),
            chapter: check.chapter,
        })),
    }
}

/**
 * The public projection of the four-part fields: an explicit allowlist like the rest of the lesson view. Each part is filled
 * only when the learner may read it (`open`, from the entitlement setting; by default Core, the opener, is the one free
 * part). A part the learner may not read is empty and named in `lockedParts`, so its payload is never sent. Null for a lesson
 * written before the four parts.
 */
export const toEssentialView = (
    essential: LessonEssential | undefined,
    open: ReadonlyArray<LessonEssentialPart>,
): LessonEssentialView | null => {
    if (essential === undefined) return null
    const has = (part: LessonEssentialPart): boolean => open.includes(part)
    const lockedParts = lockedLessonEssentialPartsOf(open)
    const opener = has("1-essential")
        ? essential.opener.map((question) => toQuestionView(question, openerActivityId(question.id)))
        : []
    // The invariants are the rules Source and Scenarios both name; either part opens them.
    const showRules = has("2-source") || has("3-scenarios")
    return {
        isLocked: lockedParts.length > 0,
        lockedParts,
        story: toStoryView(essential.story, has("1-essential")),
        opener,
        source:
            !has("2-source") || essential.source === null
                ? null
                : { langs: [...essential.source.langs], ref: essential.source.ref ?? null },
        invariants: showRules
            ? essential.invariants.map((invariant) => ({ id: invariant.id, text: invariant.text }))
            : [],
        hiddenInvariants: showRules ? (essential.hiddenInvariants?.length ?? 0) : 0,
        architecture: toArchitectureView(essential.architecture, has("2-source")),
        codeWalk: toCodeWalkViews(essential.codeWalk, has("2-source")),
        scenarios: toScenarioViews(essential.scenarios, has("3-scenarios")),
        challenges: toChallengeViews(essential.challenges, has("4-apply")),
        bugs: toBugPackView(essential.bugs, has("3-scenarios")),
        patterns: has("5-patterns") ? (essential.patterns ?? []).map((pattern) => toPatternView(pattern)) : [],
        reading: toReadingView(essential.reading, has("2-source")),
    }
}
