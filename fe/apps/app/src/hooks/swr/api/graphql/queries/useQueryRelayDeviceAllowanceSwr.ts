"use client"

import useSWR, { type SWRResponse } from "swr"
import { failing, type RelayDeviceAllowanceQuery } from "@/modules/api"
import { queryRelayDeviceAllowance } from "@/modules/api/graphql/queries/query-relay-device-allowance"

/** Cache identity of the device allowance; the SWR cache is already scoped to the viewer on screen. */
export const QUERY_RELAY_DEVICE_ALLOWANCE_SWR_KEY = "QUERY_RELAY_DEVICE_ALLOWANCE_SWR"

/** How many devices the learner may pair, as the server enforces it. */
export type RelayDeviceAllowance = RelayDeviceAllowanceQuery["relayDeviceAllowance"]

const readAllowance = async (): Promise<RelayDeviceAllowance> => {
    const { data } = await failing(() => queryRelayDeviceAllowance())
    if (data === undefined) throw new Error("relayDeviceAllowance answered no data")
    return data.relayDeviceAllowance
}

/** Reads the device allowance; `isEnabled` is false while there is no session, since the door needs one. */
export const useQueryRelayDeviceAllowanceSwr = (isEnabled: boolean): SWRResponse<RelayDeviceAllowance> =>
    useSWR<RelayDeviceAllowance>(isEnabled ? QUERY_RELAY_DEVICE_ALLOWANCE_SWR_KEY : null, readAllowance)
