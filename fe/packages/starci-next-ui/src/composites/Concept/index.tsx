import { Alert, Section, Stack, Text, type AlertProps, type ListRowData } from "@starci/grammar/common"
import type { ConceptCardView, EvidenceChipView } from "../ConceptDrawer/types"
import type { ConceptEditor, ProjectConceptLabels, ProjectConceptView } from "./types"

/** What the commands of the page do. */
interface ConceptCommands {
    readonly runProbes: () => void
    readonly openEditor: (editor: ConceptEditor) => void
}

interface ConceptPartProps {
    readonly view: ProjectConceptView
    readonly labels: ProjectConceptLabels
    readonly isProbing: boolean
    readonly on: ConceptCommands
}

interface ConceptNoticeProps extends ConceptPartProps {
    /** The words of the last refused command; empty for none. */
    readonly issueWords: string
}

interface ConceptEvidenceListProps extends ConceptPartProps {
    readonly isLoading: boolean
}

/** True when the learner can send this concept's code to the AI teacher. */
const canExplain = (concept: ConceptCardView): boolean => concept.needsCodeRead && !concept.comingSoon

/** The one way out of the failing evidence: run it again, send code again, or relearn the lesson. */
const fixOf = (props: ConceptPartProps) => {
    const { concept, deployedUrl } = props.view
    const failing = concept.chips.find((chip) => chip.runState === "error")
    if (failing?.id === "probe" && deployedUrl !== "") {
        return {
            label: props.isProbing ? props.labels.probeRunning : props.labels.probeRun,
            onAction: () => {
                if (!props.isProbing) props.on.runProbes()
            },
        }
    }
    if ((failing?.id === "code-read" || concept.rejection === undefined) && canExplain(concept)) {
        return { label: props.labels.explainOpen, onAction: () => props.on.openEditor("explain") }
    }
    const rejection = concept.rejection
    // a lesson still being written cannot be relearned
    return rejection === undefined || rejection.relearnHref === "" || concept.comingSoon
        ? undefined
        : { label: rejection.relearnLabel, href: rejection.relearnHref }
}

/** The banner of the failing evidence or the waiting question, with its one way out; undefined when nothing waits. */
const waitingOf = (props: ConceptPartProps): AlertProps | undefined => {
    const { concept } = props.view
    const rejection = concept.rejection
    const question = concept.aiQuestion === "" ? (rejection?.question ?? "") : concept.aiQuestion
    const asked = question === "" ? "" : `${props.labels.questionLabel}: ${question}`
    if (rejection === undefined && asked === "") return undefined
    const fix = fixOf(props)
    const action = fix === undefined ? {} : { action: fix }
    if (rejection === undefined) return { tone: "informative", title: asked, ...action }
    const description = asked === "" ? {} : { description: asked }
    return { tone: "negative", title: rejection.text, ...description, ...action }
}

/** What is wrong or waiting on the learner: a refused command, the failing evidence and the question of the AI teacher. */
export const ConceptNotice = (props: ConceptNoticeProps) => {
    const waiting = waitingOf(props)
    if (waiting === undefined && props.issueWords === "") return null
    return (
        <Stack gap="inline">
            {props.issueWords === "" ? null : <Alert tone="negative" title={props.issueWords} />}
            {waiting === undefined ? null : <Alert {...waiting} />}
        </Stack>
    )
}

/** The grade of the last pass, unless the chip of the row already says it. */
const gradeOf = (chip: EvidenceChipView): string => (chip.isProof ? "" : chip.mark)

/** The words under one evidence row: what the probe saw, the score of the code read, or the grade of a pass that is only practice (a proved pass is what its chip says). */
const noteOf = (props: ConceptPartProps, chip: EvidenceChipView): string => {
    const { view, labels } = props
    if (chip.id === "probe") {
        const failed = view.probeLines.find((line) => !line.passed)
        if (failed !== undefined) return failed.text
        if (view.deployedUrl === "") return labels.probeNoDeploy
        return gradeOf(chip)
    }
    if (chip.id === "code-read") {
        // the page already says the lesson is being written, once, above the list
        if (view.concept.comingSoon) return ""
        if (view.rubric.length > 0) return view.summaries.rubric
    }
    return gradeOf(chip)
}

/** The command of one evidence row; test and e2e results only arrive from a run of the learner, so they have none. */
const commandOf = (props: ConceptPartProps, chip: EvidenceChipView, variant: "primary" | "border"): Partial<ListRowData> => {
    const { view, labels } = props
    if (chip.id === "probe") {
        return {
            action: {
                label: props.isProbing ? labels.probeRunning : labels.probeRun,
                variant,
                isPending: props.isProbing,
                isDisabled: view.deployedUrl === "" || props.isProbing,
                press: props.on.runProbes,
            },
            actionPlacement: "end",
        }
    }
    if (chip.id === "code-read" && canExplain(view.concept)) {
        return {
            action: { label: labels.explainOpen, variant, press: () => props.on.openEditor("explain") },
            actionPlacement: "end",
        }
    }
    return {}
}

/** The chip whose command leads the page: the first one not passed, while nothing is failing above. */
const leadOf = (view: ProjectConceptView): string | undefined =>
    view.concept.rejection !== undefined || view.concept.aiQuestion !== ""
        ? undefined
        : view.concept.chips.find(
              (chip) =>
                  chip.runState !== "done" &&
                  ((chip.id === "probe" && view.deployedUrl !== "") || (chip.id === "code-read" && canExplain(view.concept))),
          )?.id

/** A code address that wraps after a "/" or a "#" (a zero-width space there), never inside a name. */
const breakableAddress = (address: string): string => address.replaceAll(/[/#]/g, "$&\u200B")

/** One row per evidence the concept needs, then where its code lives and the lesson that teaches it. */
export const ConceptEvidenceList = (props: ConceptEvidenceListProps) => {
    const { concept } = props.view
    const { labels } = props
    const lead = leadOf(props.view)
    const offered = waitingOf(props)?.action?.label
    const evidence = concept.chips.map((chip): ListRowData => {
        const words = noteOf(props, chip)
        // a note is a sentence of its own under the row title, so it starts with a capital
        const note = words.charAt(0).toLocaleUpperCase("vi") + words.slice(1)
        const command = commandOf(props, chip, chip.id === lead ? "primary" : "border")
        return {
            id: chip.id,
            title: chip.label,
            ...(chip.runState === undefined
                ? { description: [chip.state, note].filter(Boolean).join(" · ") }
                : { ...(note === "" ? {} : { description: note }), badges: [{ label: chip.state, state: chip.runState }] }),
            // the banner above already carries this command
            ...(command.action !== undefined && command.action.label === offered ? {} : command),
        }
    })
    const where: ReadonlyArray<ListRowData> = concept.comingSoon
        ? []
        : [
              {
                  id: "where",
                  title: labels.where,
                  description: breakableAddress(concept.where),
                  action: { label: labels.change, variant: "border", press: () => props.on.openEditor("pointer") },
                  actionPlacement: "end",
              },
          ]
    const lesson: ReadonlyArray<ListRowData> =
        concept.lessonHref === ""
            ? []
            : [
                  {
                      id: "lesson",
                      title: labels.lesson,
                      description: concept.lessonTitle,
                      // a lesson still being written is named, but has nothing to open
                      ...(concept.comingSoon
                          ? {}
                          : {
                                action: { label: labels.openLesson, variant: "border" as const, href: concept.lessonHref },
                                actionPlacement: "end" as const,
                            }),
                  },
              ]
    return (
        <>
            {concept.comingSoon ? <Text tone="muted">{labels.comingSoon}</Text> : null}
            <Section
                kind="list"
                title={labels.slotsTitle}
                headingLevel={2}
                isLoading={props.isLoading}
                items={[...evidence, ...where, ...lesson]}
                empty={null}
            />
        </>
    )
}
