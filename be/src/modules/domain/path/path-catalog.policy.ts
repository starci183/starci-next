import type { PathCheckDefinition, PathDefinition, PathText } from "./path.contracts"
import type { MessageBundle } from "@modules/platform/i18n"
import { PATH_COPY } from "./messages/path.messages"

/** The text of a key in both locales, read from `messages`; a key it does not have shows as itself, so a gap is visible and never blank. */
export const textFrom = (messages: MessageBundle, key: string): PathText => ({
    vi: messages.vi[key] ?? key,
    en: messages.en[key] ?? key,
})

const copy = (key: string): PathText => textFrom(PATH_COPY, key)

const verified = (key: string): PathCheckDefinition => ({ text: copy(key), selfReported: false })

const reported = (key: string): PathCheckDefinition => ({ text: copy(key), selfReported: true })

const step = (
    pathId: string,
    id: string,
    stage: PathDefinition["steps"][number]["stage"],
    part: PathDefinition["steps"][number]["part"],
): PathDefinition["steps"][number] => ({ id, stage, part, title: copy(`${pathId}.step.${id}`) })

/**
 * The five outcome paths (decision.learning-program.outcome-layer and the journeys of the program records). A path strings the
 * parts into a concrete done; the parts stay usable alone. A step whose lesson the teacher is still writing is still listed,
 * because the learner needs the whole road. The words live in the message file, under the keys named here.
 */
export const PATH_DEFINITIONS: ReadonlyArray<PathDefinition> = [
    {
        id: "founder",
        kind: "build",
        title: copy("founder.title"),
        pitch: copy("founder.pitch"),
        done: copy("founder.done"),
        checks: [
            verified("founder.check.1"),
            verified("founder.check.2"),
            verified("founder.check.3"),
            reported("founder.check.4"),
        ],
        weeks: 16,
        steps: [
            step("founder", "understand-http", "understand", "essentials"),
            step("founder", "understand-launch", "understand", "essentials"),
            step("founder", "build-with-agent", "build", "projects"),
            step("founder", "build-product", "build-ai", "projects"),
            step("founder", "build-launch", "build-ai", "projects"),
            step("founder", "prove-profile", "prove", "profile"),
        ],
    },
    {
        id: "ai-engineer",
        kind: "agent",
        title: copy("ai-engineer.title"),
        pitch: copy("ai-engineer.pitch"),
        done: copy("ai-engineer.done"),
        checks: [
            verified("ai-engineer.check.1"),
            verified("ai-engineer.check.2"),
            verified("ai-engineer.check.3"),
            verified("ai-engineer.check.4"),
            reported("ai-engineer.check.5"),
        ],
        weeks: 18,
        steps: [
            step("ai-engineer", "understand-loop", "understand", "essentials"),
            step("ai-engineer", "understand-http", "understand", "essentials"),
            step("ai-engineer", "remember-ai", "remember", "review"),
            step("ai-engineer", "build-labs", "build", "projects"),
            step("ai-engineer", "build-agent", "build-ai", "projects"),
            step("ai-engineer", "build-deploy", "build-ai", "projects"),
            step("ai-engineer", "prove-profile", "prove", "profile"),
        ],
    },
    {
        id: "backend-fullstack",
        kind: "job",
        title: copy("backend-fullstack.title"),
        pitch: copy("backend-fullstack.pitch"),
        done: copy("backend-fullstack.done"),
        checks: [
            verified("backend-fullstack.check.1"),
            verified("backend-fullstack.check.2"),
            reported("backend-fullstack.check.3"),
        ],
        weeks: 20,
        steps: [
            {
                id: "understand-backend",
                stage: "understand",
                part: "essentials",
                title: copy("backend-fullstack.step.understand-backend"),
            },
            {
                id: "remember-decks",
                stage: "remember",
                part: "review",
                title: copy("backend-fullstack.step.remember-decks"),
            },
            {
                id: "solve-patterns",
                stage: "solve",
                part: "practice",
                title: copy("backend-fullstack.step.solve-patterns"),
            },
            { id: "build-apps", stage: "build", part: "projects", title: copy("backend-fullstack.step.build-apps") },
            { id: "build-ai", stage: "build-ai", part: "projects", title: copy("backend-fullstack.step.build-ai") },
            {
                id: "prove-profile",
                stage: "prove",
                part: "profile",
                title: copy("backend-fullstack.step.prove-profile"),
            },
        ],
    },
    {
        id: "devops-sre",
        kind: "job",
        title: copy("devops-sre.title"),
        pitch: copy("devops-sre.pitch"),
        done: copy("devops-sre.done"),
        checks: [
            verified("devops-sre.check.1"),
            verified("devops-sre.check.2"),
            verified("devops-sre.check.3"),
            reported("devops-sre.check.4"),
        ],
        weeks: 18,
        steps: [
            {
                id: "understand-infra",
                stage: "understand",
                part: "essentials",
                title: copy("devops-sre.step.understand-infra"),
            },
            { id: "remember-decks", stage: "remember", part: "review", title: copy("devops-sre.step.remember-decks") },
            {
                id: "build-containerise",
                stage: "build",
                part: "projects",
                title: copy("devops-sre.step.build-containerise"),
            },
            { id: "build-ai", stage: "build-ai", part: "projects", title: copy("devops-sre.step.build-ai") },
            { id: "prove-profile", stage: "prove", part: "profile", title: copy("devops-sre.step.prove-profile") },
        ],
    },
    {
        id: "system-design-senior",
        kind: "job",
        title: copy("system-design-senior.title"),
        pitch: copy("system-design-senior.pitch"),
        done: copy("system-design-senior.done"),
        checks: [
            verified("system-design-senior.check.1"),
            verified("system-design-senior.check.2"),
            reported("system-design-senior.check.3"),
        ],
        weeks: 14,
        steps: [
            {
                id: "understand-distributed",
                stage: "understand",
                part: "essentials",
                title: copy("system-design-senior.step.understand-distributed"),
            },
            {
                id: "remember-decks",
                stage: "remember",
                part: "review",
                title: copy("system-design-senior.step.remember-decks"),
            },
            {
                id: "build-services",
                stage: "build",
                part: "projects",
                title: copy("system-design-senior.step.build-services"),
            },
            { id: "build-ai", stage: "build-ai", part: "projects", title: copy("system-design-senior.step.build-ai") },
            {
                id: "prove-profile",
                stage: "prove",
                part: "profile",
                title: copy("system-design-senior.step.prove-profile"),
            },
        ],
    },
]

/** The definition of a path, or null for an id the catalog does not have. */
export const definitionOf = (pathId: string): PathDefinition | null =>
    PATH_DEFINITIONS.find((definition) => definition.id === pathId) ?? null
