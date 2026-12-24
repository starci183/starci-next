/**
 * The declaration of the test world: selection and overrides only. The service list and the image versions come from the stack
 * definition (`.starcistacks/dev`); the library runs the Postgres of every connection real behind toxiproxy, applies db/bootstrap.sql and db/migrations once per
 * run through the cli app and boots the api apps in process.
 */
import { defineTestWorld, type TestWorldApi } from "@starci/test-world"
import {
    CAREER_ENTITIES,
    COMMERCE_ENTITIES,
    CORE_ENTITIES,
    IDENTITY_ENTITIES,
} from "@modules/platform/database/entities"
import { judge0Fake } from "./fakes/judge0/judge0.client"
import { openrouterFake } from "./fakes/openrouter/openrouter.client"
import { payosFake } from "./fakes/payos/payos.client"
import { AppModule as CareerApiApp } from "../../../apps/career-api/src/app.module"
import { AppModule as CommerceApiApp } from "../../../apps/commerce-api/src/app.module"
import { AppModule as IdentityApiApp } from "../../../apps/identity-api/src/app.module"
import { AppModule as LearningApiApp } from "../../../apps/learning-api/src/app.module"
import { WORLD_BUCKET } from "./object-storage-world.options"
import {
    careerApiOptionsOf,
    commerceApiOptionsOf,
    identityApiOptionsOf,
    learningApiOptionsOf,
    platformBase,
} from "./test-apps.options"
import { bootstrap } from "./migrate.client"

/** The entities of every context, so a builder can store its rows through the run's one connection. */
const WORLD_ENTITIES = [...new Set([...IDENTITY_ENTITIES, ...COMMERCE_ENTITIES, ...CORE_ENTITIES, ...CAREER_ENTITIES])]

const world: TestWorldApi = defineTestWorld({
    stack: ".starcistacks/dev/app",
    stacks: {
        postgresql: { connections: [{ name: "primary", entities: WORLD_ENTITIES }] },
        mail: {},
        minio: { buckets: [WORLD_BUCKET] },
        qdrant: {},
        redis: {},
    },
    fakes: {
        payos: payosFake(),
        openrouter: openrouterFake(),
        judge0: judge0Fake(),
    },
    apps: {
        "identity-api": { module: IdentityApiApp, options: identityApiOptionsOf },
        "commerce-api": { module: CommerceApiApp, options: commerceApiOptionsOf, rawBody: true },
        "learning-api": { module: LearningApiApp, options: learningApiOptionsOf },
        "career-api": { module: CareerApiApp, options: careerApiOptionsOf, rawBody: true },
    },
    migrate: { module: bootstrap, options: (w) => ({ url: w.db["primary"]?.url ?? "" }) },
    modules: { base: platformBase },
})

/** Registers the hooks that boot and close the world around a spec and answers its handle; call it inside `describe`. */
export const useTestWorld: TestWorldApi["useTestWorld"] = world.useTestWorld

/** The contract layer: the real integration client against a provider sandbox, in a `contract-spec`. */
export const useSandbox: TestWorldApi["useSandbox"] = world.useSandbox
