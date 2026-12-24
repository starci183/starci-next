"use client"

import { useHarnessTrialsScreen } from "@/hooks/harnessTrials"
import { HarnessTrialsBase } from "./component"

/** The connected trials page: reads the traps of the learner's tool and hands the resolved screen to the presentational block. */
export const HarnessTrials = () => {
    const screen = useHarnessTrialsScreen()
    return <HarnessTrialsBase props={screen.props} on={screen.on} />
}
