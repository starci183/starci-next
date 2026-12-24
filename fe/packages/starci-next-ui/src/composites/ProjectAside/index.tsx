import { CodeBlock, Stack, Text } from "@starci/grammar/common"
import type { ProjectDetailLabels } from "./types"

/** What the layout note needs: the words. */
type ProjectAsideProps = { readonly labels: ProjectDetailLabels }

/** The starci/ layout: the tree, where tests live and how practice differs from proof. It stands inside the row that folds it. */
export const ProjectAside = (props: ProjectAsideProps) => (
    <Stack gap="inline">
        <CodeBlock label={props.labels.layoutTitle} code={props.labels.layoutTree} lineNumbers={false} />
        <Text>{props.labels.layoutTests}</Text>
        <Text tone="muted">{props.labels.layoutTestsText}</Text>
        <Text tone="muted">{props.labels.layoutFlow}</Text>
    </Stack>
)
