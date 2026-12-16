import {
    DEFAULT_ESSENTIAL_FREE_PARTS,
    ESSENTIAL_PARTS,
    type EssentialPartsList,
} from "./entitlement.contracts"

/** Option slice carrying the free parts of an Essentials lesson. */
export interface EssentialFreePartsOption {
    /** Optional list of Essentials lesson parts open without Premium. */
    readonly essentialFreeParts?: EssentialPartsList
}

/** The parts of an Essentials lesson that need no Premium: the app's setting over the default (Opening only). */
export const essentialFreePartsOf = (options: EssentialFreePartsOption): EssentialPartsList =>
    options.essentialFreeParts ?? DEFAULT_ESSENTIAL_FREE_PARTS

/** The parts a learner may read: every part with Premium, the free parts without. */
export const openEssentialPartsOf = (free: EssentialPartsList, isPremium: boolean): EssentialPartsList =>
    isPremium ? ESSENTIAL_PARTS : ESSENTIAL_PARTS.filter((part) => free.includes(part))

/** The parts of the list a learner may not read: what the view marks locked and what a door refuses. */
export const lockedEssentialPartsOf = (open: EssentialPartsList): EssentialPartsList =>
    ESSENTIAL_PARTS.filter((part) => !open.includes(part))
