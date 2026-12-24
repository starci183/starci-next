/** One choice of a choice list, with the words that explain it. */
export type ProjectChoice = { readonly id: string; readonly label: string; readonly description?: string }

/** The fixed words of the new-project screen. */
export type ProjectNewLabels = {
    readonly breadcrumbs: string
    readonly projects: string
    readonly title: string
    readonly description: string
    readonly infoLabel: string
    readonly kindLabel: string
    readonly trackLabel: string
    readonly name: string
    readonly repo: string
    readonly namePlaceholder: string
    readonly repoPlaceholder: string
    readonly deployed: string
    readonly deployedHint: string
    readonly submit: string
    readonly submitting: string
    readonly cancel: string
    readonly initTitle: string
    readonly initNote: string
    readonly initCommandLabel: string
    /** The command that adds the kit before the project exists, so it carries no project id. */
    readonly initCommand: string
    /** What the command before the create adds, and that the created page gives it with the project id. */
    readonly initAdds: string
    /** What the command of a created project adds. */
    readonly initAddsCreated: string
    readonly runCommandLabel: string
    readonly runNote: string
    readonly createdTitle: string
    readonly createdNoticeTitle: string
    readonly createdNoticeText: string
    readonly secretLabel: string
    readonly copy: string
    readonly copied: string
    readonly copyFailed: string
    readonly openProject: string
}

/** What the form holds. */
export type ProjectNewState = {
    readonly name: string
    readonly kind: string
    readonly track: string
    readonly repoUrl: string
    readonly deployedUrl: string
}

/** The project just created, already in words: the secret the server answers once, where the project opens and the commands to run in the repo. */
export type ProjectCreatedView = {
    readonly secret: string
    readonly href: string
    readonly initCommand: string
    /** Undefined when the project has no milestone to run. */
    readonly runCommand: string | undefined
}
