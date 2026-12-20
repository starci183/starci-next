import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Test } from "@nestjs/testing"
import { NodeProcessPort } from "./check-flow-local-process.adapter"

const build = async (): Promise<NodeProcessPort> => {
    const moduleRef = await Test.createTestingModule({ providers: [NodeProcessPort] }).compile()
    return moduleRef.get(NodeProcessPort)
}

/** The temp folders the tests made, removed after each test. */
const made: Array<string> = []

afterEach(() => {
    made.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true }))
})

/** A fresh temp folder for one test. */
const folder = (): string => {
    const dir = mkdtempSync(join(tmpdir(), "starci-process-"))
    made.push(dir)
    return dir
}

/** Writes a script into a folder and answers its path. */
const script = (dir: string, name: string, body: string): string => {
    const file = join(dir, name)
    writeFileSync(file, body)
    return file
}

describe("NodeProcessPort", () => {
    it("runs a Node script through this Node, feeding stdin and keeping both streams and the exit code", async () => {
        const port = await build()
        const dir = folder()
        const file = script(
            dir,
            "echo.js",
            [
                'let raw = ""',
                'process.stdin.on("data", (chunk) => { raw += chunk })',
                'process.stdin.on("end", () => {',
                "    process.stdout.write(`first ${process.argv[2]}\\nsecond ${raw}\\nlast`)",
                "    process.stderr.write(`env ${process.env.STARCI_PROBE}`)",
                "    process.exit(3)",
                "})",
            ].join("\n"),
        )
        const lines: Array<string> = []

        const result = await port.run({
            command: file,
            args: ["arg-1"],
            cwd: dir,
            env: { STARCI_PROBE: "on" },
            stdin: "payload",
            timeoutMs: 20_000,
            shell: false,
            onStdoutLine: (line) => lines.push(line),
        })

        expect(result).toMatchObject({
            exitCode: 3,
            stdout: "first arg-1\nsecond payload\nlast",
            stderr: "env on",
            timedOut: false,
        })
        expect(lines).toEqual(["first arg-1", "second payload", "last"])
    })
})

describe("NodeProcessPort failures", () => {
    it("stops a process that outlives its deadline and answers -1", async () => {
        const port = await build()
        const dir = folder()
        const file = script(dir, "hang.js", "setTimeout(() => undefined, 60_000)\n")

        const result = await port.run({ command: file, args: [], cwd: dir, timeoutMs: 200, shell: false })

        expect(result).toMatchObject({ exitCode: -1, timedOut: true })
    })

    it("answers -1 with the cause on stderr, never rejecting, when the program cannot start", async () => {
        const port = await build()
        const dir = folder()

        const result = await port.run({
            command: join(dir, "no-such-program"),
            args: [],
            cwd: dir,
            timeoutMs: 5000,
            shell: false,
        })

        expect(result.exitCode).toBe(-1)
        expect(result.timedOut).toBe(false)
        expect(result.stderr).toContain("ENOENT")
    })

    it("runs shell text as a whole command", async () => {
        const port = await build()
        const dir = folder()

        const result = await port.run({ command: "echo shell-ok", args: [], cwd: dir, timeoutMs: 20_000, shell: true })

        expect(result.exitCode).toBe(0)
        expect(result.stdout.trim()).toBe("shell-ok")
    })
})
