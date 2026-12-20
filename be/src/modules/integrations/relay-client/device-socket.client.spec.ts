import { Test } from "@nestjs/testing"
import { openDeviceSocket } from "./device-socket.client"

type Listener = (arg: unknown) => void
type AuthCallback = (give: (payload: Record<string, unknown>) => void) => void

interface SocketIoOpts {
    readonly auth: AuthCallback
}

interface FakeSocket {
    readonly authHistory: Array<Record<string, unknown>>
    readonly close: jest.Mock
    readonly connect: jest.Mock
    readonly on: (event: string, listener: Listener) => void
    readonly trigger: (event: string, arg?: unknown) => void
    readonly requestAuth: () => Record<string, unknown>
}

interface SocketSlot {
    active: FakeSocket | null
}

const createFakeSocket = (authCallback: AuthCallback): FakeSocket => {
    const listeners = new Map<string, Array<Listener>>()
    const authHistory: Array<Record<string, unknown>> = []
    const requestAuth = (): Record<string, unknown> => {
        let captured: Record<string, unknown> = {}
        authCallback((payload) => {
            captured = payload
            authHistory.push(payload)
        })
        return captured
    }
    return {
        authHistory,
        close: jest.fn(),
        connect: jest.fn(),
        on: (event, listener) => {
            const list = listeners.get(event) ?? []
            list.push(listener)
            listeners.set(event, list)
        },
        trigger: (event, arg) => {
            for (const listener of listeners.get(event) ?? []) listener(arg)
        },
        requestAuth,
    }
}

const createConnector = (slot: SocketSlot) => (_url: string, opts: SocketIoOpts): FakeSocket => {
    slot.active = createFakeSocket(opts.auth)
    return slot.active
}

const OPEN_SOCKET: unique symbol = Symbol("spec.open-device-socket")

const buildOpener = async (): Promise<typeof openDeviceSocket> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: OPEN_SOCKET, useValue: openDeviceSocket }],
    }).compile()
    return moduleRef.get<typeof openDeviceSocket>(OPEN_SOCKET)
}

describe("openDeviceSocket", () => {
    it("hands over pushed frames, tracks the last frame id, and sends it on reconnect", async () => {
        const open = await buildOpener()
        const slot: SocketSlot = { active: null }
        const frames: Array<unknown> = []
        const status: Array<string> = []
        const connection = open(
            "http://127.0.0.1:9999",
            "good",
            {
                onFrame: (frame) => frames.push(frame),
                onStatus: (line) => status.push(line),
            },
            createConnector(slot),
        )
        const socket = slot.active
        expect(socket).not.toBeNull()
        if (socket === null) return

        expect(socket.requestAuth()).toEqual({ deviceToken: "good" })
        socket.trigger("connect")
        socket.trigger("relay", { id: "hello:s1", type: "hello", deviceId: "d-1" })
        socket.trigger("relay", { id: "manifest:m-1", type: "manifest" })
        expect(status).toContain("connected")
        expect(frames).toHaveLength(2)
        expect(socket.requestAuth()).toEqual({ deviceToken: "good", after: "manifest:m-1" })

        connection.close()
        await expect(connection.ended).resolves.toBe("closed")
        expect(socket.close).toHaveBeenCalled()
    })

    it("ends for good with a line when StarCi refuses the device token", async () => {
        const open = await buildOpener()
        const slot: SocketSlot = { active: null }
        const connection = open(
            "http://127.0.0.1:9999",
            "revoked",
            {
                onFrame: () => undefined,
                onStatus: () => undefined,
            },
            createConnector(slot),
        )
        const socket = slot.active
        expect(socket).not.toBeNull()
        if (socket === null) return

        // socket.io-client surfaces the relay's handshake refusal as an Error carrying the relay's error code as its message.
        socket.trigger("connect_error", new Error("RELAY_DEVICE_REVOKED"))
        await expect(connection.ended).resolves.toContain("refused this device")
        expect(socket.close).toHaveBeenCalled()
    })
})
