import { RateWindowEntity } from "./rate-window.entity"

export { RateWindowEntity }

/** The entities of the http-security capability, named in every api database's entity list of platform/database/entities.ts: each service counts its rate windows in its own database. */
export const httpSecurityEntities: ReadonlyArray<new () => object> = [RateWindowEntity]
