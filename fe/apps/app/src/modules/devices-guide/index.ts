import type { useTranslations } from "next-intl"
import type { DevicesPairBaseProps, DevicesRelayGuide, DevicesRule } from "@/modules/types"

/** The translator of the devices namespace. */
type Translate = ReturnType<typeof useTranslations>

const RELAY_TASKS = ["service", "update", "remove"] as const
const INSTALL_ERRORS = ["notFound", "node", "permission", "code", "service"] as const

/** Builds the tasks of a machine that has Relay, and the common errors of the install. The install itself is the screen's three steps. */
export const relayGuideOf = (t: Translate): DevicesRelayGuide => ({
    tasks: RELAY_TASKS.map((key) => ({
        title: t(`tasks.${key}.title`),
        command: t(`tasks.${key}.command`),
        note: t(`tasks.${key}.note`),
    })),
    errors: INSTALL_ERRORS.map((key) => ({
        id: key,
        title: t(`install.errors.${key}.title`),
        note: t(`install.errors.${key}.note`),
    })),
})

/** What each closed row of the screen answers: counts read off the guides and rules it holds. */
export const summariesOf = (
    t: Translate,
    guide: DevicesRelayGuide,
    rules: ReadonlyArray<DevicesRule>,
): DevicesPairBaseProps["props"]["summaries"] => {
    const allowed = rules.filter((rule) => rule.isAllowed).length
    return {
        connectMore: t("connectMoreSummary"),
        tasks: t("tasks.summary"),
        errors: t("errorsSummary", { count: guide.errors.length }),
        rules: t("rulesSummary", { allowed, denied: rules.length - allowed }),
    }
}

/** Builds the CLI permission rules list. */
export const rulesOf = (t: Translate): ReadonlyArray<DevicesRule> =>
    (["run", "send", "relay", "prove", "files"] as const).map((key) => ({
        id: key,
        text: t(`rule.${key}.text`),
        note: t.has(`rule.${key}.note`) ? t(`rule.${key}.note`) : undefined,
        isAllowed: key === "run" || key === "send" || key === "relay",
    }))
