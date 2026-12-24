import { Code, Text } from "@starci/grammar/common"

/** What the line needs: the sentence, with a command or a name between backticks. */
type CodeTextProps = {
    readonly text: string
    readonly tone?: "default" | "muted"
    readonly isLoading?: boolean
}

/** A sentence that names commands, files or services: what stands between backticks is drawn as inline code. */
export const CodeText = (props: CodeTextProps) => (
    <Text as="p" tone={props.tone ?? "default"} isLoading={props.isLoading === true}>
        {props.text.split("`").map((part, index) => (index % 2 === 1 ? <Code key={`c:${part}`}>{part}</Code> : part))}
    </Text>
)
