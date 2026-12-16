import { createPublicEnv } from "@starci/next-data"
import { apiUrl } from "@/modules/config"

const identityEnv = createPublicEnv(["NEXT_PUBLIC_IDENTITY_API_URL"])

/** Resolves the origin of the identity service that serves `/auth/*` doors, falling back to `apiUrl()`. */
export const identityApiOrigin = (): string => {
    const raw = identityEnv.publicEnv("NEXT_PUBLIC_IDENTITY_API_URL")
    return raw !== undefined && raw !== "" ? raw.replace(/\/+$/u, "") : apiUrl()
}
