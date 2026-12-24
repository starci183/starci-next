import type { DataSlot } from "../SlotView"

/** The identity of the learner as it is drawn: the name, the email, the avatar and the goal path, in words. */
export type ProfileIdentityView = {
    /** The name that shows: the one the learner chose, else a neutral "no name yet". */
    readonly shownName: string
    /** What the name field holds now. */
    readonly nameValue: string
    readonly email: string
    readonly avatarUrl: string | null
    /** The name the avatar's initials are drawn from: the learner's own name, the account email while there is none; the same in the app header. */
    readonly avatarName: string
    readonly goalTitle: string | null
    readonly canSaveName: boolean
    /** Whether the learner has set neither a name nor an avatar yet (a first visit, read by the profile editor). */
    readonly isNew: boolean
    /** How many characters the name holds and the most it may hold. */
    readonly nameCount: string
}

/** One verified CV line with its proof link. */
export type ProfileCvLine = {
    readonly itemId: string
    readonly part: string
    readonly line: string
    readonly signed: string
    readonly evidence: string
    readonly code: string
    readonly url: string
    readonly isPublic: boolean
    /** Whether the last change of the public switch is still saving or failed. */
    readonly lineState: "idle" | "saving" | "failed"
}

/** The verified CV lines and what still waits. */
export type ProfileCvView = {
    /** The muted line under the section: how many verified lines a job referral needs, and that the CV link appears with the first. */
    readonly caption: string
    readonly lines: ReadonlyArray<ProfileCvLine>
}

/** The combined CV link: where it lives, whether it is public and whether it has anything to show. */
export type ProfileCvLinkView = {
    readonly url: string
    readonly isPublic: boolean
    readonly verifiedCount: number
}

/** One paired device in words. */
export type ProfileDeviceView = {
    readonly id: string
    readonly name: string
    readonly detail: string
    readonly isOnline: boolean
}

/** The plan of the learner in words. */
export type ProfilePlanView = { readonly isPremium: boolean; readonly status: string; readonly note: string }

/** One key figure of the profile ribbon: what it counts, the stored count, an optional unit and where it leads. */
export type ProfileFigure = {
    readonly id: string
    readonly term: string
    readonly value: number
    /** Follows the value in a lighter face: the threshold the count is read against ("/ 3"). */
    readonly unit?: string
    /** The page the figure opens, when it has one (the verified count opens Experience). */
    readonly href?: string
}

/** The ribbon of the profile: the progress counts and, once the experience read settles, the verified count against the jobs threshold. */
export type ProfileFiguresView = {
    readonly figures: ReadonlyArray<ProfileFigure>
    /** Whether the verified count is in the ribbon; without it (its read failed) the way to Experience stands beside the way to Progress. */
    readonly hasExperience: boolean
}

/** The fixed words of the profile (view and edit). */
export type ProfileHubLabels = {
    readonly title: string
    readonly editTitle: string
    /** The line under the editor's title: that something is not saved yet; none while nothing changed. */
    readonly editMeta: string | undefined
    readonly edit: string
    readonly cancel: string
    readonly saveChanges: string
    readonly crumbLabel: string
    readonly crumbProfile: string
    readonly crumbEdit: string
    readonly profileHref: string
    readonly editHref: string
    readonly identityTitle: string
    readonly avatarTitle: string
    readonly avatarLabel: string
    readonly upload: string
    /** Under the picture frame while a file is over it. */
    readonly drop: string
    readonly uploadAnother: string
    readonly remove: string
    readonly uploading: string
    readonly avatarHint: string
    readonly nameLabel: string
    readonly namePlaceholder: string
    readonly nameHint: string
    readonly issue: string
    readonly goalTitle: string
    readonly goalDescription: string
    readonly goalNone: string
    readonly goalChoose: string
    readonly goalChange: string
    readonly goalHref: string
    readonly cvLinkTitle: string
    readonly cvLinkLabel: string
    readonly cvLinkCopy: string
    readonly cvLinkCopied: string
    readonly cvLinkCopyError: string
    readonly cvLinkSwitch: string
    readonly cvLinkSwitchHint: string
    readonly cvLinkEmpty: string
    readonly cvLinkNone: string
    readonly cvLinkPublic: string
    readonly cvLinkPrivate: string
    readonly cvLinkOpen: string
    readonly cvTitle: string
    readonly cvEmptyTitle: string
    readonly cvEmpty: string
    readonly cvEmptyAction: string
    readonly cvEmptyHref: string
    readonly verified: string
    readonly verifyLinkLabel: string
    readonly lineShown: string
    readonly lineShownHint: string
    readonly lineSaving: string
    readonly lineFailed: string
    readonly lineHidden: string
    readonly lineCopy: string
    readonly lineCopied: string
    readonly accountTitle: string
    readonly devicesTitle: string
    readonly devicesManage: string
    readonly devicesHref: string
    readonly devicesEmpty: string
    readonly online: string
    readonly offline: string
    readonly planTitle: string
    readonly planManage: string
    readonly planHref: string
    readonly figuresLabel: string
    readonly progressLink: string
    readonly progressHref: string
    readonly experienceLink: string
    readonly experienceHref: string
    readonly savedTitle: string
    readonly savedText: string
    readonly removeTitle: string
    readonly removeText: string
    readonly removeKeep: string
    readonly removeConfirm: string
    readonly unsaved: string
}

/** The slots of the profile page, one per read, so a part that fails or is hidden does not take the others with it. */
export type ProfileHubViews = {
    readonly identity: DataSlot<ProfileIdentityView>
    readonly cvLink: DataSlot<ProfileCvLinkView>
    readonly cv: DataSlot<ProfileCvView>
    readonly devices: DataSlot<ReadonlyArray<ProfileDeviceView>>
    readonly plan: DataSlot<ProfilePlanView>
    readonly figures: DataSlot<ProfileFiguresView>
}

/** The fake identity with the geometry of a settled one. */
export const IDENTITY_PLACEHOLDER: ProfileIdentityView = {
    shownName: "xxxxxx",
    nameValue: "xxxxxx",
    email: "xxxxxx",
    avatarUrl: null,
    avatarName: "xxxxxx",
    goalTitle: "xxxxxx",
    canSaveName: false,
    isNew: false,
    nameCount: "0/60",
}

/** The fake CV link with the geometry of a settled one. */
export const CV_LINK_PLACEHOLDER: ProfileCvLinkView = { url: "xxxxxxxxxxxxxxxx", isPublic: false, verifiedCount: 1 }

/** The fake CV with the geometry of a settled one. */
export const CV_PLACEHOLDER: ProfileCvView = {
    caption: "xxxxxxxxxxxxxxxx",
    lines: [1, 2].map((index) => ({
        itemId: `placeholder-${index}`,
        part: "xxxxxx",
        line: "xxxxxxxxxxxxxx",
        signed: "xxxxxx",
        evidence: "xxxxxx",
        code: "xxxxxx",
        url: "xxxxxx",
        isPublic: false,
        lineState: "idle",
    })),
}

/** The fake devices with the geometry of a settled list. */
export const DEVICES_PLACEHOLDER: ReadonlyArray<ProfileDeviceView> = [1].map((index) => ({
    id: `placeholder-${index}`,
    name: "xxxxxx",
    detail: "xxxxxxxxxx",
    isOnline: false,
}))

/** The fake plan with the geometry of a settled one. */
export const PLAN_PLACEHOLDER: ProfilePlanView = { isPremium: false, status: "xxxxxx", note: "xxxxxxxxxxxx" }

/** The fake ribbon with the geometry of a settled one: four figures, the last with its unit. */
export const FIGURES_PLACEHOLDER: ProfileFiguresView = {
    figures: [
        ...[1, 2, 3].map((index) => ({ id: `f${index}`, term: "\u00a0".repeat(12), value: 0 })),
        { id: "f4", term: "\u00a0".repeat(12), value: 0, unit: "/ 3" },
    ],
    hasExperience: true,
}

/** The outcome of the last copy of a verification link: whether the clipboard took it. */
export type CopiedLine = { readonly itemId: string; readonly isDone: boolean }
