"use client"

import { useTranslations } from "next-intl"
import { useCallback } from "react"
import { useRefusalToast } from "@/modules/toast"

/** The refusal of the weekly goal: `say` tells it, `closeLast` closes the last one as a new save begins. */
type GoalRefusal = { readonly say: () => void; readonly closeLast: () => void }

/** Says that the weekly goal was not saved, when no field of its dialog is wrong. */
export const useGoalRefusal = (): GoalRefusal => {
    const t = useTranslations("app.hub")
    const { refuse, closeLast } = useRefusalToast()
    const say = useCallback(() => refuse({ title: t("streak.goalFailed") }), [refuse, t])
    return { say, closeLast }
}
