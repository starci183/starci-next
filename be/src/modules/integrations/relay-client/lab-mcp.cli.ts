import { resolve } from "node:path"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { conceptGraphOf } from "./concept-graph.policy"
import { runCaseAndReport } from "./lab-case.cli"
import { sendCaseEvent } from "./lab-case-upload.cli"
import { isLoopbackUrl } from "./lab-manifest.policy"
import { labMcpServerOf, type LabMcpDeps } from "./lab-mcp.adapter"
import {
    conceptGraphPathOf,
    labWorkspaceOf,
    readHintLedger,
    readLabReport,
    readTextFile,
    writeHintLedger,
} from "./lab-workspace.adapter"
import type { CliIo } from "./relay-client.contracts"

/** What `starci-relay mcp` is given. */
export interface LabMcpOptions {
    /** A concept graph file to read instead of the lab's `.starci/concepts.yaml`. */
    readonly concepts?: string | undefined
    /**
     * The lab folder, for an editor whose MCP config cannot set the working folder (a global Codex config, say); the current folder
     * otherwise. A folder inside the lab works too: the lab root is looked for upwards.
     */
    readonly dir?: string | undefined
}

/** Result of a loopback GET inspect call. */
export interface LoopbackGetResult {
    /** The HTTP status code of the response, or 0 when no response came back. */
    readonly status: number
    /** The response body as text, empty when the request failed. */
    readonly text: string
    /** The error that stopped the request, present only when the call failed. */
    readonly cause?: unknown
}

/**
 * GETs a loopback url and never follows a redirect: a view that redirects could otherwise send the assistant's request to another
 * host. The loopback check is repeated here, on the filled url, so this function is safe on its own and not only behind the schema.
 */
export const loopbackGet = async (
    url: string,
    request: CliIo["fetch"],
): Promise<LoopbackGetResult> => {
    if (!isLoopbackUrl(url)) return { status: 0, text: "" }
    try {
        const answer = await request(url, { method: "GET", headers: {}, body: "" })
        return { status: answer.status, text: answer.text }
    } catch (cause) {
        return { status: 0, text: "", cause }
    }
}

/**
 * `starci-relay mcp`: serves the lab MCP over stdio for the lab of the current folder until the client closes the stream.
 *
 * stdout carries the JSON-RPC stream and nothing else, so every word to the learner goes to stderr (`io.err`) and the tests run
 * quiet. A folder without a valid lab refuses before the server starts: an editor shows the stderr line, and a server that started
 * anyway would only answer errors.
 */
export const mcpCommand = async (io: CliIo, cwd: string, options: LabMcpOptions, version: string): Promise<number> => {
    const here = options.dir === undefined ? cwd : resolve(cwd, options.dir)
    const workspace = labWorkspaceOf(here)
    if (workspace.kind === "no-lab") {
        io.err(`starci-relay mcp: no starci-lab.yaml in ${here} or a parent; start the MCP from the lab folder.`)
        return 2
    }
    if (workspace.kind === "invalid") {
        io.err(`starci-relay mcp: ${workspace.root}/starci-lab.yaml is not valid:`)
        workspace.problems.forEach((problem) => io.err(`  - ${problem}`))
        return 2
    }
    const { root, manifest } = workspace
    const graphPath = conceptGraphPathOf(root, options.concepts, here)
    const graphText = graphPath === null ? null : readTextFile(graphPath)
    const deps: LabMcpDeps = {
        manifest,
        concepts: graphText === null ? null : conceptGraphOf(graphText),
        runCase: (item) => runCaseAndReport(io, root, manifest, item, true),
        sendEvent: (event) => sendCaseEvent(io, manifest, event),
        now: () => new Date(io.now()).toISOString(),
        readReport: () => readLabReport(root, manifest),
        readHints: () => readHintLedger(io.env, manifest),
        writeHints: (ledger) => writeHintLedger(io.env, manifest, ledger, new Date(io.now()).toISOString()),
        get: (url) => loopbackGet(url, io.fetch),
        version,
    }
    const server = labMcpServerOf(deps)
    const transport = new StdioServerTransport()
    // The protocol layer reports a closed transport through `onclose`; the end of stdin is watched too, since a client that just
    // exits ends the stream without a close message, and the command must then end instead of keeping the process alive.
    const closed = new Promise<void>((resolve) => {
        server.server.onclose = () => resolve()
        process.stdin.once("end", () => resolve())
    })
    await server.connect(transport)
    io.err(`starci-relay mcp: lab ${manifest.lab} / ${manifest.lessonId} at ${root}`)
    await closed
    await server.close()
    return 0
}
