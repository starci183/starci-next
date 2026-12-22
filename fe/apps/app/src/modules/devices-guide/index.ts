import type { useTranslations } from "next-intl"
import type { DevicesInstallGuide, DevicesPairBaseProps, DevicesRule } from "@/modules/types"

/** The translator of the devices namespace. */
type Translate = ReturnType<typeof useTranslations>

const INSTALL_STEPS = ["prereq", "install", "login", "service", "update", "remove"] as const
const INSTALL_ERRORS = ["notFound", "node", "permission", "code", "service"] as const

/** Builds the relay installation guide steps and common errors. */
export const installOf = (t: Translate): DevicesInstallGuide => ({
    steps: INSTALL_STEPS.map((key) => ({
        title: t(`install.steps.${key}.title`),
        command: t(`install.steps.${key}.command`),
        note: t(`install.steps.${key}.note`),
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
    install: DevicesInstallGuide,
    rules: ReadonlyArray<DevicesRule>,
): DevicesPairBaseProps["props"]["summaries"] => {
    const allowed = rules.filter((rule) => rule.isAllowed).length
    return {
        connectMore: t("connectMoreSummary"),
        install: t("installSummary", { count: install.steps.length }),
        errors: t("errorsSummary", { count: install.errors.length }),
        rules: t("rulesSummary", { allowed, denied: rules.length - allowed }),
        mcpCommands: t("mcpCommandsSummary"),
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
