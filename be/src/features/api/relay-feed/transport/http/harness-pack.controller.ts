import { Controller, Get, Param, StreamableFile } from "@nestjs/common"
import type { QueryBus } from "@nestjs/cqrs"
import { Credential, CurrentCredential, type CredentialPrincipal } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { GetHarnessPackQuery } from "../../application/get-harness-pack.query"
import { toHarnessPackOptions } from "./relay-archive.mapper"

@Controller("api/relay/harness")
/**
 * The byte doors of /harness for a paired device (device token).
 */
export class HarnessPackController {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Streams `source/` and `e2e/` of a build as application/gzip; never `hidden/`. */
    @Get("build/:buildId/source.tgz")
    @Credential({ kind: "tool-token" })
    async build(
        @CurrentCredential() credential: CredentialPrincipal,
        @Param("buildId") buildId: string,
    ): Promise<StreamableFile> {
        const found = await this.queryBus.execute(
            new GetHarnessPackQuery({
                request: {
                    device: { learnerId: credential.workspaceId, deviceId: credential.subject },
                    kind: "build",
                    key: buildId,
                },
            }),
        )
        return new StreamableFile(found.content, toHarnessPackOptions(found.content, buildId, "source"))
    }

    /** Streams the probe files and fixtures of one doctor tool. */
    @Get("doctor/:tool/probes.tgz")
    @Credential({ kind: "tool-token" })
    async doctor(
        @CurrentCredential() credential: CredentialPrincipal,
        @Param("tool") tool: string,
    ): Promise<StreamableFile> {
        const found = await this.queryBus.execute(
            new GetHarnessPackQuery({
                request: {
                    device: { learnerId: credential.workspaceId, deviceId: credential.subject },
                    kind: "doctor-pack",
                    key: tool,
                },
            }),
        )
        return new StreamableFile(found.content, toHarnessPackOptions(found.content, tool, "probes"))
    }

    /** Streams one trial trap folder (`trap.yaml` and `repo/`). */
    @Get("trial/:trap/trap.tgz")
    @Credential({ kind: "tool-token" })
    async trap(
        @CurrentCredential() credential: CredentialPrincipal,
        @Param("trap") trap: string,
    ): Promise<StreamableFile> {
        const found = await this.queryBus.execute(
            new GetHarnessPackQuery({
                request: {
                    device: { learnerId: credential.workspaceId, deviceId: credential.subject },
                    kind: "trap",
                    key: trap,
                },
            }),
        )
        return new StreamableFile(found.content, toHarnessPackOptions(found.content, trap, "trap"))
    }
}
