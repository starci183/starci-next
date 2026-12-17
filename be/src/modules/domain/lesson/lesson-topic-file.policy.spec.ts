import { Test } from "@nestjs/testing"
import { topicSourceOf } from "./lesson-topic-file.policy"

const TOPIC_FILE_POLICY: unique symbol = Symbol("lesson.topic-file-policy")

const build = async (): Promise<typeof topicSourceOf> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: TOPIC_FILE_POLICY, useFactory: () => topicSourceOf }],
    }).compile()
    return moduleRef.get<typeof topicSourceOf>(TOPIC_FILE_POLICY)
}

const FILE = `
schema: starci-next-seed-standard/essentials-topic@1
status: draft
author: ai-placeholder
title: API Reliability
from: starci-next-seed-standard essentials
modules: []
details:
  description: "The same request sent multiple times must produce a single result."
  prerequisites:
    - "How an HTTP request flows through the backend."
  related:
    - backend-framework
    - caching
`

describe("topicSourceOf", () => {
    it("reads the title, where it comes from, the source modules and the page copy of a topic.yaml", async () => {
        const parse = await build()
        expect(parse(FILE)).toEqual({
            issue: null,
            source: {
                title: "API Reliability",
                from: "starci-next-seed-standard essentials",
                modules: [],
                details: {
                    description: "The same request sent multiple times must produce a single result.",
                    prerequisites: ["How an HTTP request flows through the backend."],
                    related: ["backend-framework", "caching"],
                },
            },
        })
    })

    it("keeps the course modules the file names and drops the malformed ones", () => {
        const result = topicSourceOf(
            "title: T\nfrom: F\nmodules:\n  - { course: 1-system-design-mastery, index: 3 }\n  - { course: x }\n",
        )
        expect(result.source?.modules).toEqual([{ course: "1-system-design-mastery", index: 3 }])
        expect(result.source?.details).toBeUndefined()
    })

    it.each([
        ["from: F", "has no title"],
        ["title: T", "has no from"],
        ["- a\n- b", "is not a mapping"],
    ])("refuses %j", (text, issue) => {
        expect(topicSourceOf(text)).toEqual({ source: null, issue })
    })

    it("refuses text that is not yaml", () => {
        expect(topicSourceOf("title: [unclosed").issue).toMatch(/^is not valid yaml/u)
    })
})
