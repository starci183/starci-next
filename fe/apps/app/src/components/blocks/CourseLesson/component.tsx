import {
    Alert,
    Button,
    Grid,
    Page,
    Pane,
    PaneGrid,
    PaneSection,
    Stack,
    type PageHeaderContent,
} from "@starci/grammar/common"
import {
    CourseArchitecture,
    CourseArchitectureRail,
    CourseAudit,
    CourseAuditRail,
    CourseCaseLoop,
    CourseIntro,
    CourseIntroLab,
    CoursePattern,
    CourseProduction,
    SlotView,
} from "@starci-next/ui"
import { slotFrameOf } from "@/modules/types"
import type { ReactNode } from "react"
import { CourseLessonLab } from "./lab"
import type { CourseLessonBaseProps, CourseLessonScreenView, CourseLessonNoticeView } from "./types"

interface NoticeProps {
    readonly notice: CourseLessonNoticeView
    readonly base: CourseLessonBaseProps
}

interface NoticesProps {
    readonly base: CourseLessonBaseProps
    readonly view: CourseLessonScreenView
}

const noticeActionOf = (props: NoticeProps) => {
    const { notice, base } = props
    const { action } = notice
    if (action !== undefined && notice.isPlans) return { label: action.label, href: base.props.plansHref }
    const { page } = action ?? { page: undefined }
    if (action !== undefined && page !== undefined) {
        return { label: action.label, onAction: () => base.on.openPage(page, action.caseId) }
    }
    return { label: base.props.labels.dismiss, onAction: base.on.dismissHint }
}

const Notice = (props: NoticeProps) => (
    <Alert
        tone="cautionary"
        title={props.notice.title}
        description={props.notice.text}
        action={noticeActionOf(props)}
    />
)

const Notices = (props: NoticesProps) => (
    <>
        {props.view.missing === undefined ? null : <Notice notice={props.view.missing} base={props.base} />}
        {props.view.hintNotice === undefined ? null : <Notice notice={props.view.hintNotice} base={props.base} />}
    </>
)

/** Main column of a split page with page notices centered at the reading measure above the primary content. */
const withNotices = (props: CourseLessonBaseProps, view: CourseLessonScreenView, primary: ReactNode): ReactNode =>
    view.missing === undefined && view.hintNotice === undefined ? (
        primary
    ) : (
        <Stack gap="section">
            <Stack gap="row" measure="reading">
                <Notices base={props} view={view} />
            </Stack>
            {primary}
        </Stack>
    )

const splitLabBodyOf = (
    props: CourseLessonBaseProps,
    view: CourseLessonScreenView,
    primary: ReactNode,
    labView: CourseLessonScreenView["introLab"],
    targetPage: "setup" | "submit",
    isLoading: boolean,
): ReactNode => (
    <Grid
        kind="main-rail"
        railWidth="wide"
        align="start"
        primary={withNotices(props, view, primary)}
        rail={<CourseIntroLab view={labView} isLoading={isLoading} onStart={() => props.on.openPage(targetPage)} />}
    />
)

const architectureBodyOf = (props: CourseLessonBaseProps, view: CourseLessonScreenView, isLoading: boolean): ReactNode => (
    <Grid
        kind="main-rail"
        railWidth="wide"
        align="start"
        primary={withNotices(
            props,
            view,
            <CourseArchitecture view={view.architecture} labels={props.props.labels.architecture} isLoading={isLoading} />,
        )}
        rail={
            <CourseArchitectureRail
                view={view.architectureRail}
                isLoading={isLoading}
                onNext={() => props.on.openPage(view.next?.page ?? "happy")}
            />
        }
    />
)

const submitBodyOf = (props: CourseLessonBaseProps, view: CourseLessonScreenView, isLoading: boolean): ReactNode => (
    <Grid
        kind="main-rail"
        railWidth="wide"
        align="start"
        primary={withNotices(
            props,
            view,
            <Stack gap="row" measure="reading">
                <CourseLessonLab data={props.props.lab} on={props.on.lab} part="all" />
                {view.production === undefined ? null : (
                    <CourseProduction view={view.production} labels={props.props.labels.production} />
                )}
            </Stack>,
        )}
        rail={
            <CourseIntroLab
                view={{
                    ...view.patternLab,
                    start: view.missing?.action?.label ?? "",
                    caption: view.missing?.text ?? view.patternLab.caption,
                }}
                isLoading={isLoading}
                onStart={() => props.on.openPage(view.missing?.action?.page ?? "unhappy", view.missing?.action?.caseId)}
            />
        }
    />
)

const auditBodyOf = (props: CourseLessonBaseProps, view: CourseLessonScreenView, isLoading: boolean): ReactNode => (
    <Grid
        kind="main-rail"
        railWidth="wide"
        align="start"
        primary={withNotices(
            props,
            view,
            <CourseAudit view={view.audit} labels={props.props.labels.audit} isLoading={isLoading} />,
        )}
        rail={view.auditRail === undefined ? null : <CourseAuditRail view={view.auditRail} isLoading={isLoading} />}
    />
)

const loopBodyOf = (props: CourseLessonBaseProps, view: CourseLessonScreenView, isLoading: boolean): ReactNode => (
    <Grid
        kind="main-rail"
        railWidth="wide"
        align="start"
        primary={withNotices(
            props,
            view,
            <Stack gap="row">
                <Stack gap="inline" measure="reading">
                    <CourseLessonLab data={props.props.lab} on={props.on.lab} part="notice" />
                </Stack>
                <CourseCaseLoop
                    view={view.loop}
                    labels={props.props.labels.loop}
                    isLoading={isLoading}
                    onSelect={props.on.selectCase}
                    onHint={props.on.openHint}
                    onSolution={props.on.openSolution}
                    onPredict={props.on.predict}
                />
            </Stack>,
        )}
        rail={<CourseLessonLab data={props.props.lab} on={props.on.lab} part="panel" />}
    />
)

const setupBodyOf = (props: CourseLessonBaseProps, view: CourseLessonScreenView): ReactNode => (
    <Stack gap="section">
        <Notices base={props} view={view} />
        <CourseLessonLab data={props.props.lab} on={props.on.lab} part="all" />
    </Stack>
)

const pageContentOf = (props: CourseLessonBaseProps, view: CourseLessonScreenView, isLoading: boolean): ReactNode => {
    switch (view.page) {
        case "intro":
            return splitLabBodyOf(
                props,
                view,
                <CourseIntro view={view.intro} labels={props.props.labels.intro} isLoading={isLoading} />,
                view.introLab,
                "setup",
                isLoading,
            )
        case "happy":
        case "unhappy":
            return loopBodyOf(props, view, isLoading)
        case "pattern":
            return splitLabBodyOf(
                props,
                view,
                <CoursePattern view={view.pattern} labels={props.props.labels.pattern} isLoading={isLoading} />,
                view.patternLab,
                "submit",
                isLoading,
            )
        case "architecture":
            return architectureBodyOf(props, view, isLoading)
        case "submit":
            return submitBodyOf(props, view, isLoading)
        case "audit":
            return auditBodyOf(props, view, isLoading)
        case "setup":
            return setupBodyOf(props, view)
    }
}

const headerOf = (view: CourseLessonScreenView, props: CourseLessonBaseProps): PageHeaderContent => ({
    breadcrumbs: {
        label: props.props.labels.breadcrumbs,
        items: [
            { id: "essentials", label: props.props.labels.essentials, href: props.props.catalogHref },
            ...(view.courseTitle === "" || view.courseTitle === view.title
                ? []
                : [{ id: "course", label: view.courseTitle, href: props.props.catalogHref }]),
            { id: "lesson", label: view.title },
        ],
    },
    title: view.title,
    titleScale: "standard",
    ...(view.description === "" ? {} : { description: view.description }),
    meta: view.meta,
    tabs: {
        label: props.props.labels.tabsLabel,
        kind: "views",
        selectedKey: view.page,
        items: props.props.labels.pageTabs,
        onSelect: (key) => {
            const tab = props.props.labels.pageTabs.find((each) => each.id === key)
            if (tab !== undefined) props.on.openPage(tab.id)
        },
    },
    ...(view.next === undefined
        ? {}
        : {
              actions: (
                  <Button variant="primary" onPress={() => props.on.openPage(view.next?.page ?? "intro")}>
                      {view.next.label}
                  </Button>
              ),
          }),
})

/** One lab lesson in seven pages: intro, setup, architecture, happy/unhappy loops, recap, submit, and dev audit. */
export const CourseLessonBase = (props: CourseLessonBaseProps) => {
    const { slot, placeholder, slotLabels, labels } = props.props
    const { isLoading, header } = slotFrameOf(slot, placeholder, {
        header: (view) => headerOf(view, props),
        headerFallback: {
            title: labels.essentials,
            breadcrumbs: { label: labels.breadcrumbs, items: [{ id: "essentials", label: labels.essentials }] },
        },
    })
    return (
        <Page chrome="panes" layout="workspace" isLoading={isLoading} header={header}>
            <PaneGrid label={labels.essentials} areas={{ base: ["main"] }} columns={{ base: ["fill"] }} rows={{ base: ["fill"] }}>
                <Pane area="main">
                    <PaneSection gap="section">
                        <SlotView<CourseLessonScreenView>
                            slot={slot}
                            placeholder={placeholder}
                            labels={slotLabels}
                            errorDescription={props.props.errorText}
                            forbiddenDescription={labels.forbidden}
                            forbiddenAction={
                                <Button variant="primary" href={props.props.isGuest ? props.props.signInHref : props.props.plansHref}>
                                    {props.props.isGuest ? labels.signIn : labels.upgrade}
                                </Button>
                            }
                            onRetry={props.on.retry}
                            render={(view, loading) => pageContentOf(props, view, loading)}
                        />
                    </PaneSection>
                </Pane>
            </PaneGrid>
        </Page>
    )
}
