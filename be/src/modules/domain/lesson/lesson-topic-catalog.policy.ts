import type { LessonTopicCatalog, LessonTopicSource } from "./lesson-topic.contracts"
import { LESSON_TOPIC_COPY } from "./messages/lesson.messages"

/**
 * The topic level of the catalog (group, topic, lesson): the topic each lesson belongs to, and for each topic its title, the
 * source course modules it comes from and the description, prerequisites and related topics the Topic page shows, as
 * decision.essentials.categories keeps them. The Vietnamese page copy lives in the lesson message catalog
 * (`LESSON_TOPIC_COPY`); it is the UXUI draft and the teacher may rewrite it.
 */
const LESSON_TOPIC_BY_LESSON: Readonly<Record<string, string>> = {
    "request-response-lifecycle": "backend-framework",
    "server-state-cache-lifecycle": "server-state",
    "cqrs-read-models": "communication-patterns",
    "unit-testing-behavior": "testing-strategy",
    "health-probe-semantics": "kubernetes",
    "vpc-routing": "cloud-networking",
    "agent-harness-control-loop": "llm-agents",
    "transactions-and-isolation": "databases",
    "indexing-and-query-plans": "databases",
    idempotency: "api-reliability",
}

/**
 * The V1 content folder each lesson replaces in its topic path, as decision.essentials.categories `topics.map.<lesson>.source`
 * keeps it; the topic page shows the lesson on that row. Health probes replaces the Kubernetes probes row of DevOps module 18:
 * its legacy reference is the TypeScript health endpoint of Fullstack module 16, which is not a row of the Kubernetes path.
 */
const LESSON_SOURCE_BY_LESSON: Readonly<Record<string, string>> = {
    "request-response-lifecycle":
        "courses/0-fullstack-mastery/modules/0-nestjs-core-and-request-lifecycle/contents/1-request-response-lifecycle",
    "server-state-cache-lifecycle":
        "courses/0-fullstack-mastery/modules/4-server-state-with-tanstack-query/contents/0-usequery-and-cache-lifecycle",
    "cqrs-read-models":
        "courses/1-system-design-mastery/modules/3-communication-patterns/contents/6-cqrs-and-read-models",
    "unit-testing-behavior": "courses/0-fullstack-mastery/modules/18-testing-strategy/contents/0-vitest-unit-tests",
    "health-probe-semantics":
        "courses/2-devops-mastery/modules/18-kubernetes-core-and-internals/contents/4-probes-autoscaling-and-rollouts",
    "vpc-routing": "courses/2-devops-mastery/modules/2-aws-foundations/contents/1-vpc-subnet-routing-and-igw",
    "agent-harness-control-loop": "courses/3-ai-llm-mastery/modules/0-llm-and-the-api/contents/1-calling-the-model-api",
}

/** The Vietnamese page copy of a topic key; a key the catalog lacks shows as itself, so a gap is visible and never blank. */
const topicCopy = (key: string): string => LESSON_TOPIC_COPY.vi[key] ?? key

const LESSON_TOPICS: Readonly<Record<string, LessonTopicSource>> = {
    "backend-framework": {
        title: "Backend framework (NestJS)",
        from: "Fullstack module 0",
        modules: [{ course: "0-fullstack-mastery", index: 0 }],
        details: {
            description: topicCopy("topic.backend-framework.description"),
            prerequisites: [
                topicCopy("topic.backend-framework.prerequisite.1"),
                topicCopy("topic.backend-framework.prerequisite.2"),
            ],
            related: ["testing-strategy", "communication-patterns"],
        },
    },
    "server-state": {
        title: "Server state (TanStack Query)",
        from: "Fullstack module 4",
        modules: [{ course: "0-fullstack-mastery", index: 4 }],
        details: {
            description: topicCopy("topic.server-state.description"),
            prerequisites: [
                topicCopy("topic.server-state.prerequisite.1"),
                topicCopy("topic.server-state.prerequisite.2"),
            ],
            related: ["backend-framework"],
        },
    },
    "communication-patterns": {
        title: "Communication patterns",
        from: "System Design module 3",
        modules: [{ course: "1-system-design-mastery", index: 3 }],
        details: {
            description: topicCopy("topic.communication-patterns.description"),
            prerequisites: [
                topicCopy("topic.communication-patterns.prerequisite.1"),
                topicCopy("topic.communication-patterns.prerequisite.2"),
            ],
            related: ["backend-framework", "kubernetes"],
        },
    },
    "testing-strategy": {
        title: "Testing strategy",
        from: "Fullstack module 18",
        modules: [{ course: "0-fullstack-mastery", index: 18 }],
        details: {
            description: topicCopy("topic.testing-strategy.description"),
            prerequisites: [topicCopy("topic.testing-strategy.prerequisite.1")],
            related: ["backend-framework", "server-state"],
        },
    },
    kubernetes: {
        title: "Kubernetes",
        from: topicCopy("topic.kubernetes.from"),
        modules: [
            { course: "1-system-design-mastery", index: 2 },
            { course: "2-devops-mastery", index: 18 },
        ],
        details: {
            description: topicCopy("topic.kubernetes.description"),
            prerequisites: [topicCopy("topic.kubernetes.prerequisite.1"), topicCopy("topic.kubernetes.prerequisite.2")],
            related: ["cloud-networking", "communication-patterns"],
        },
    },
    "cloud-networking": {
        title: "Cloud networking (VPC)",
        from: "DevOps AWS",
        modules: [],
        details: {
            description: topicCopy("topic.cloud-networking.description"),
            prerequisites: [topicCopy("topic.cloud-networking.prerequisite.1")],
            related: ["kubernetes"],
        },
    },
    "llm-agents": {
        title: "LLM & agent",
        from: topicCopy("topic.llm-agents.from"),
        modules: [
            { course: "0-fullstack-mastery", index: 20 },
            { course: "3-ai-llm-mastery", index: 0 },
        ],
        details: {
            description: topicCopy("topic.llm-agents.description"),
            prerequisites: [topicCopy("topic.llm-agents.prerequisite.1")],
            related: ["backend-framework", "testing-strategy"],
        },
    },
    databases: {
        title: topicCopy("topic.databases.title"),
        from: "starci-next-seed-standard essentials",
        modules: [],
        details: {
            description: topicCopy("topic.databases.description"),
            prerequisites: [topicCopy("topic.databases.prerequisite.1")],
            related: ["backend-framework", "api-reliability"],
        },
    },
    "api-reliability": {
        title: topicCopy("topic.api-reliability.title"),
        from: "starci-next-seed-standard essentials",
        modules: [],
        details: {
            description: topicCopy("topic.api-reliability.description"),
            prerequisites: [topicCopy("topic.api-reliability.prerequisite.1")],
            related: ["backend-framework", "databases"],
        },
    },
}

/** The teacher's catalog: the topic of each lesson and the topics themselves. */
export const DEFAULT_TOPIC_CATALOG: LessonTopicCatalog = {
    byLesson: LESSON_TOPIC_BY_LESSON,
    sources: LESSON_SOURCE_BY_LESSON,
    topics: LESSON_TOPICS,
}
