import { TestWorldError, TestWorldErrorCode } from "@starci/test-world"
import { ALLOWED_ORIGIN, type WorldAppName } from "./test-apps.options"
import type { useTestWorld } from "./use-test-world"

/** What the lab doors need of a booted world: its apps. */
type LabDoorsWorld = Pick<ReturnType<typeof useTestWorld>, "apps">

/** The stable code a refused operation carries. */
interface Refusal {
    readonly code: string
}

/** One GraphQL error entry. */
interface GraphqlErrorEntry {
    readonly extensions: Refusal
}

/** Whose credential a device token is. */
interface RelayDeviceSelfReply {
    readonly deviceId: string
    readonly learnerId: string
}

/** The answers of the relay doors by operation. */
interface RelayDoorData {
    readonly relayDeviceSelf?: RelayDeviceSelfReply
    readonly courseLab?: unknown
}

/** What a relay door answers: the data as sent, or its refusals. */
interface RelayDoorReply {
    readonly data?: RelayDoorData | null
    readonly errors?: ReadonlyArray<GraphqlErrorEntry>
}

interface PairingReply {
    readonly deviceCode: string
    readonly userCode: string
}

interface TokenReply {
    readonly deviceToken: string
}

const CONFIRM = `mutation ($input: RelayUserCodeInput!) { confirmRelayDevice(input: $input) { id } }`
const REVOKE = `mutation ($input: RevokeRelayDeviceInput!) { revokeRelayDevice(input: $input) { id } }`
const SELF = `query { relayDeviceSelf { deviceId learnerId } }`
const CASE_HINT = `mutation ($input: RelayLabCaseHintInput!) { relayLabCaseHint(input: $input) { __typename } }`
const COURSE_LAB = `query ($input: CourseLabInput!) { courseLab(input: $input) { lessonId tests { id } } }`

/** The stable code of the first refusal of a reply, or undefined for a success. */
export const refusalOf = (reply: RelayDoorReply): string | undefined => reply.errors?.[0]?.extensions.code

/** The doors of a lab in the services that own them: devices and labs in career-api, case uploads in learning-api. */
export const relayLabDoors = (world: LabDoorsWorld) => {
    const post = async <TBody>(app: WorldAppName, path: string, body: unknown, authorization?: string) => {
        const booted = world.apps[app]
        if (booted === undefined)
            throw new TestWorldError({ code: TestWorldErrorCode.NotDeclared, params: { detail: `the world boots ${app}` } })
        const headers = { origin: ALLOWED_ORIGIN, ...(authorization === undefined ? {} : { authorization }) }
        return (await booted.api.post<TBody>(path, body, { headers })).body
    }
    const career = (authorization: string, query: string, variables: unknown = {}) =>
        post<RelayDoorReply>("career-api", "/graphql/career", { query, variables }, authorization)
    return {
        /** Pairs a machine to the signed-in learner and answers its device credential. */
        async pair(bearer: string): Promise<string> {
            const device = { deviceName: "Laptop", platform: "linux" }
            const pairing = await post<PairingReply>("career-api", "/api/relay/devices/start", device)
            await career(bearer, CONFIRM, { input: { userCode: pairing.userCode } })
            const { deviceCode } = pairing
            const issued = await post<TokenReply>("career-api", "/api/relay/devices/token", { deviceCode })
            return `Bearer ${issued.deviceToken}`
        },
        /** Whose credential this is, as career-api answers it. */
        self: (authorization: string): Promise<RelayDoorReply> => career(authorization, SELF),
        /** Revokes a device of the signed-in learner. */
        revoke: (bearer: string, id: string): Promise<RelayDoorReply> => career(bearer, REVOKE, { input: { id } }),
        /** Reads a lab as the learner's page does. */
        lab: (authorization: string, courseId: string, lessonId: string): Promise<RelayDoorReply> =>
            career(authorization, COURSE_LAB, { input: { courseId, lessonId } }),
        /** Reports an opened hint of a lesson that does not exist: only the credential decides how far the call gets. */
        hintOfNoLesson: (authorization: string): Promise<RelayDoorReply> => {
            const input = {
                at: "2026-12-24T02:00:00.000Z",
                caseId: "h1",
                eventId: "33333333-3333-4333-8333-333333333333",
                lessonId: "no-such-lesson",
                level: 1,
                taskId: "course:shop-giay/no-such-lesson",
            }
            const body = { query: CASE_HINT, variables: { input } }
            return post<RelayDoorReply>("learning-api", "/graphql/learning", body, authorization)
        },
    }
}
