import { Link, Stack, Text } from "@starci/grammar/common"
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

/** The short names a language goes by. */
const LANG_ICONS: Readonly<Record<string, string>> = {
    typescript: "typescript",
    ts: "typescript",
    go: "go",
    golang: "go",
    rust: "rust",
    python: "python",
}

/** The name of one technology. Names only: Grammar's logo chip has a size only inside a diagram, here it left an empty slot. */
export const techNameOf = (icon: string): string => TECH_NAMES[LANG_ICONS[icon] ?? icon] ?? icon

type VariantsProps = {
    readonly variants: ReadonlyArray<CourseProductionVariantView>
    readonly label: string
    readonly soon: string
}

/** Language folders for the StarCi standard repo, under their name, one line like the stack under it. */
export const Variants = (props: VariantsProps) => (
    <Stack gap="inline">
        <Text as="p" role="label.item">
            {props.label}
        </Text>
        <Text as="p">
            {props.variants
                .map((variant) => (variant.status === "ready" ? variant.label : `${variant.label} (${props.soon})`))
                .join(" · ")}
        </Text>
    </Stack>
)
