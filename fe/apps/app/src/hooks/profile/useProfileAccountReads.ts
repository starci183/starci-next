"use client"

import { useQueryLearnerProgressSwr, useQueryMyPremiumSwr, useQueryRelayDevicesSwr } from "@/hooks/swr"

type ProfileAccountReads = {
    readonly progress: ReturnType<typeof useQueryLearnerProgressSwr>
    readonly devices: ReturnType<typeof useQueryRelayDevicesSwr>
    readonly premium: ReturnType<typeof useQueryMyPremiumSwr>
}

/** Reads the secondary account panels of the profile hub (progress, paired devices, and subscription). */
export const useProfileAccountReads = (locale: string, isSignedIn: boolean): ProfileAccountReads => {
    const progress = useQueryLearnerProgressSwr(locale)
    const devices = useQueryRelayDevicesSwr(isSignedIn)
    const premium = useQueryMyPremiumSwr(isSignedIn)
    return { progress, devices, premium }
}
