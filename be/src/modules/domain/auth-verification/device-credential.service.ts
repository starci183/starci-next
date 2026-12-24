import { Injectable } from "@nestjs/common"
import {
    IdentityError,
    IdentityErrorCode,
    type CredentialAuthenticator,
    type CredentialPrincipal,
} from "@modules/domain/identity"
import { InjectCareerApiGateway, type CareerApiGateway } from "@modules/integrations/career-api"

/** The credential family of a paired device's bearer token. */
const DEVICE_CREDENTIAL = "tool-token"

@Injectable()
/**
 * Admits a paired device to the `@Credential({ kind: "tool-token" })` doors of an app that does not hold the devices: career-api, which
 * does, is asked on every call whose token it is. So a revoked device is refused at once, what it uploads is written for the learner who
 * paired it and never for one it names, and while career-api is away the answer is "try again", not "refused".
 */
export class DeviceCredentialService implements CredentialAuthenticator {
    constructor(@InjectCareerApiGateway() private readonly careerApi: CareerApiGateway) {}

    /** Proves the bearer device token; another credential family or a missing bearer is refused without asking. */
    async authenticate(
        metadata: Parameters<CredentialAuthenticator["authenticate"]>[0],
        authorization: string,
    ): Promise<CredentialPrincipal> {
        const token = /^Bearer ([A-Za-z0-9_-]+)$/u.exec(authorization)?.[1]
        if (metadata.kind !== DEVICE_CREDENTIAL || token === undefined)
            throw new IdentityError({ code: IdentityErrorCode.Unauthenticated })
        const device = await this.careerApi.relayDeviceSelf(token)
        return { kind: DEVICE_CREDENTIAL, subject: device.deviceId, workspaceId: device.learnerId }
    }
}
