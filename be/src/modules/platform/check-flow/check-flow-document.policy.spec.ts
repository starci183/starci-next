import { Test } from "@nestjs/testing"
import { FLOW_FENCE, flowOfMarkdown, flowOfYaml } from "./check-flow-document.policy"

const CHECK_FLOW_DOCUMENT_POLICY: unique symbol = Symbol("check-flow.document")

/** The policy under test, resolved through a testing module as the unit spec standard asks. */
interface CheckFlowDocumentPolicy {
    readonly flowOfYaml: typeof flowOfYaml
    readonly flowOfMarkdown: typeof flowOfMarkdown
}

const policy = async (): Promise<CheckFlowDocumentPolicy> => {
    const moduleRef = await Test.createTestingModule({
        providers: [
            {
                provide: CHECK_FLOW_DOCUMENT_POLICY,
                useFactory: (): CheckFlowDocumentPolicy => ({ flowOfYaml, flowOfMarkdown }),
            },
        ],
    }).compile()
    return moduleRef.get<CheckFlowDocumentPolicy>(CHECK_FLOW_DOCUMENT_POLICY)
}

const FLOW_YAML = [
    "id: orders",
    "needs: [endpoint, sample]",
    "pass: ok",
    "steps:",
    "  - id: one",
    '    request: { method: GET, path: "{{endpoint.path}}" }',
    "    expect:",
    "      - { that: status, is: 2xx, fail: bad }",
].join("\n")

describe("check-flow document policy", () => {
    it("reads a flow from a YAML document", async () => {
        const { flowOfYaml: read } = await policy()

        const parsed = read(FLOW_YAML)

        expect(parsed.ok).toBe(true)
        expect(parsed.ok ? parsed.flow.id : null).toBe("orders")
    })

    it("answers the first line of the YAML error for text that is not YAML", async () => {
        const { flowOfYaml: read } = await policy()

        const parsed = read("id: [unclosed")

        expect(parsed.ok).toBe(false)
        const issues = parsed.ok ? [] : parsed.issues
        expect(issues).toHaveLength(1)
        expect(issues[0]?.at).toBe("")
        expect(issues[0]?.message).not.toContain("\n")
    })

    it("reads the one fenced flow block of a markdown file and ignores the prose", async () => {
        const { flowOfMarkdown: read } = await policy()
        const markdown = `# Orders\n\nPost an order.\n\n\`\`\`yaml ${FLOW_FENCE}\n${FLOW_YAML}\n\`\`\`\n\nMore prose.\n`

        const parsed = read(markdown)

        expect(parsed.ok ? parsed.flow.id : parsed.issues).toBe("orders")
    })

    it("refuses a markdown file without a flow block, naming the fence it looked for", async () => {
        const { flowOfMarkdown: read } = await policy()

        const parsed = read("# Orders\n\n```yaml\nid: x\n```\n")

        expect(parsed).toEqual({ ok: false, issues: [{ at: "", message: "has no ```yaml starci-flow block" }] })
    })
})
