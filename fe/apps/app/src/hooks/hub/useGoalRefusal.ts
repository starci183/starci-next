"use client"

import { useTranslations } from "next-intl"
import { useCallback } from "react"
import { useRefusalToast } from "@/modules/toast"

/** Says that the weekly goal was not saved, when no field of its dialog is wrong. */
export const useGoalRefusal = (): (() => void) => {
    const t = useTranslations("app.hub")
    const refuse = useRefusalToast()
    return useCallback(() => refuse({ title: t("streak.goalFailed") }), [refuse, t])
}
