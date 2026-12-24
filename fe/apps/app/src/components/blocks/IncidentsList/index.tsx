"use client"

import { useLocale, useTranslations } from "next-intl"
import { authoredCountOf, incidentGroupsOf, useIncidentWords } from "@/hooks/incidents"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryIncidentsSwr } from "@/hooks/swr"
import { INCIDENTS_PLACEHOLDER, IncidentsListBase } from "./component"

/** The connected incident list: reads the live Essentials lessons with the status of their incident and words every row. */
export const IncidentsList = () => {
    const t = useTranslations("app.incidents")
    const locale = useLocale()
    const read = useQueryIncidentsSwr(locale)
    const words = useIncidentWords()
    return (
        <IncidentsListBase
            props={{
                slot: mapSlot(slotOfSwr(read), (rows) => ({
                    count:
                        authoredCountOf(rows) === 0 ? undefined : t("factAuthored", { count: authoredCountOf(rows) }),
                    groups: incidentGroupsOf(rows, words),
                })),
                placeholder: {
                    ...INCIDENTS_PLACEHOLDER,
                    count: t("factAuthored", { count: 0 }),
                },
                slotLabels: useSlotLabels()(t("empty"), { title: t("errorTitle"), text: t("errorText") }),
                labels: {
                    title: t("title"),
                    description: t("description"),
                    runnerNote: t("runnerNote"),
                    empty: t("empty"),
                    noneTitle: t("noneTitle"),
                    noneBody: t("noneBody"),
                    noneAction: t("noneAction"),
                    crumbLearn: t("crumbLearn"),
                    trailLabel: t("trailLabel"),
                },
            }}
            on={{ retry: () => void read.mutate() }}
        />
    )
}
