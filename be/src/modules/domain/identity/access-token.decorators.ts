import { createParamDecorator, type ExecutionContext } from "@nestjs/common"
import { requestOf } from "@modules/platform/http-security"
import { IdentityError, IdentityErrorCode } from "./errors/identity.error"

/**
 * The access token `AuthGuard` verified for the signed-in caller, for a door that must ask another service about that same person.
 * It goes to that service in a header and nowhere else: never into a log, an address or a table.
 */
export const CurrentAccessToken: (...dataOrPipes: Array<unknown>) => ParameterDecorator = createParamDecorator(
    (_data: unknown, context: ExecutionContext): string => {
        const request = requestOf(context)
        const token = /^Bearer (\S+)$/iu.exec(request.headers.authorization ?? "")?.[1]
        if (request.identityPrincipal === undefined || token === undefined) {
            throw new IdentityError({ code: IdentityErrorCode.Unauthenticated })
        }
        return token
    },
)
