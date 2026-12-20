import type { RelayEssentialPart } from "./relay-lesson.port"

/** The parts of an Essentials lesson open without Premium: the Essence part, as the lesson capability's default opens it. */
export const RELAY_FREE_ESSENTIAL_PARTS: ReadonlyArray<RelayEssentialPart> = ["1-essential"]

/** True when a part of an Essentials lesson is open to every learner, Premium or not. */
export const isFreeEssentialPart = (part: RelayEssentialPart): boolean => RELAY_FREE_ESSENTIAL_PARTS.includes(part)
