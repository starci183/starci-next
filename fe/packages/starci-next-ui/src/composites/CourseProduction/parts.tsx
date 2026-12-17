import { Badge, Cluster, Link, Stack, Text } from "@starci/grammar/common"
import { LogoChip, techIconColors, techIcons } from "@starci/grammar/core/ext/graph"
import type { CourseProductionLinkView, CourseProductionVariantView } from "./types"

type LinksProps = { readonly links: ReadonlyArray<CourseProductionLinkView>; readonly externalHint: string }

/** External links of a repo, each opening in a new tab. */
export const Links = (props: LinksProps) => (
    <Stack gap="identity">
        {props.links.map((link) => (
            <Link key={link.url} href={link.url} kind="external" externalHint={props.externalHint}>
                {link.path}
            </Link>
        ))}
    </Stack>
)

const TECH_NAMES: Readonly<Record<string, string>> = {
    typescript: "TypeScript",
    javascript: "JavaScript",
    nestjs: "NestJS",
    express: "Express",
    nodedotjs: "Node.js",
    postgresql: "PostgreSQL",
    mysql: "MySQL",
    mongodb: "MongoDB",
    redis: "Redis",
    docker: "Docker",
    kubernetes: "Kubernetes",
    rabbitmq: "RabbitMQ",
    apachekafka: "Kafka",
    jest: "Jest",
    go: "Go",
    rust: "Rust",
    python: "Python",
}

/** Language icon lookup for standard repo variants. */
export const LANG_ICONS: Readonly<Record<string, string>> = {
    typescript: "typescript",
    ts: "typescript",
    go: "go",
    golang: "go",
    rust: "rust",
    python: "python",
}

type TechProps = { readonly icon: string; readonly label?: string }

/** One technology logo chip and display name. */
export const Tech = (props: TechProps) => {
    const mark = techIcons[props.icon]
    return (
        <Cluster gap="identity" align="center" wrap={false}>
            {mark === undefined ? null : <LogoChip icon={mark} color={techIconColors[props.icon]} />}
            <Text>{props.label ?? TECH_NAMES[props.icon] ?? props.icon}</Text>
        </Cluster>
    )
}

type VariantsProps = { readonly variants: ReadonlyArray<CourseProductionVariantView>; readonly soon: string }

/** Language folder badges for the StarCi standard repo. */
export const Variants = (props: VariantsProps) => (
    <Cluster gap="row" align="center">
        {props.variants.map((variant) =>
            variant.status === "ready" ? (
                <Badge key={variant.lang} tone="accent">{variant.label}</Badge>
            ) : (
                <Badge key={variant.lang} tone="muted">{`${variant.label} · ${props.soon}`}</Badge>
            ),
        )}
    </Cluster>
)
