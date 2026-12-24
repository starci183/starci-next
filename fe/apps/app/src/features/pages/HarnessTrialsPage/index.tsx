import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { HarnessTrials } from "@/components/blocks/HarnessTrials"
import type { ReactElement } from "react"

/** The document title of the trials page, from the catalog of the requested locale. */
export const harnessTrialsPageMetadata = async (): Promise<Metadata> => {
    const t = await getTranslations("app.harness.trials")
    return { title: t("title") }
}

/** The trials page: a server owner that mounts the block that reads and draws it. */
export const HarnessTrialsPage = (): ReactElement => <HarnessTrials />
