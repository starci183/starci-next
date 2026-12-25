# next-staging configuration

The service and job keys below are namespace-local Kubernetes Secrets. No credential is embedded in the values file. They come from two places:

- The deploy makes the ones declared under `deploy.k3s.secrets` in [application-stacks.yaml](../../../../application-stacks.yaml) from the sealed files.
- [`grant.sh`](../../../../../charts/starci-next/ci/deploy-access/grant.sh) makes `db-admin`, `db-app`, `db-migrate` and `db-bootstrap` once, on the machine, with random passwords. They are in no file and nobody has seen them. Never seal a copy: a deploy would put it back after a `rotate-login`. A new machine gets new ones, before the database is restored there.

What each one holds:

- db-app holds IDENTITY_DB_URL, COMMERCE_DB_URL, CORE_DB_URL, CAREER_DB_URL, as identity_app, commerce_app, app_be and career_app
- auth holds AUTH_JWT_PRIVATE_KEY
- google holds GOOGLE_CLIENT_SECRET
- storage holds STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY
- github holds GITHUB_CLIENT_SECRET
- relay holds RELAY_MANIFEST_SIGNING_KEY
- payos holds PAYOS_CHECKSUM_KEY, PAYOS_API_KEY
- sepay holds SEPAY_IPN_SECRET_KEY, SEPAY_SIGNING_SECRET_KEY
- ai holds OPENROUTER_API_KEY
- db-admin holds POSTGRES_PASSWORD
- db-migrate holds IDENTITY_DB_URL, COMMERCE_DB_URL, CORE_DB_URL, CAREER_DB_URL, as identity_migrator, commerce_migrator, core_migrator and career_migrator
- db-bootstrap holds DATABASE_URL (postgres on the same database as db-migrate), CORE_DB_APP_PASSWORD (matches db-app), CORE_DB_READONLY_PASSWORD, IDENTITY_DB_APP_PASSWORD, IDENTITY_DB_READONLY_PASSWORD, COMMERCE_DB_APP_PASSWORD, COMMERCE_DB_READONLY_PASSWORD, CAREER_DB_APP_PASSWORD, and CAREER_DB_READONLY_PASSWORD. Only the bootstrap and grants hooks receive it.
- registry-deploy holds .dockerconfigjson
- registry-backup holds REGISTRY_BACKUP_PASSWORD, the login `next-staging-backup` of the registry. Only the backup jobs receive it.

The API uses CORE_DB_URL as app_be, the migration hook as core_migrator. The schema and pool settings are CORE_DB_SCHEMA, CORE_DB_POOL_MAX and CORE_DB_ACQUIRE_TIMEOUT. The only credential mounted on the database server is POSTGRES_PASSWORD. MinIO and the static-assets job use MINIO_ROOT_USER_FILE and MINIO_ROOT_PASSWORD_FILE from the same namespace-local storage mount. Only statics/ is public. Retain the previous Swarm identities solely for rollback until the owner retires them.

## Chờ điền

Outside keys that still hold a stand-in: a random value of the right shape that carries the word `placeholder`. While a key is a stand-in its feature is off and the service names it at start (`keysToFill`). A pair half real, half stand-in refuses to start and names the key.

| Key | Where to get it | Where to put it | What it turns on |
| --- | --- | --- | --- |
| `PAYOS_CLIENT_ID` | my.payos.vn, the payment channel | `infra/k3s/values.yaml`, services commerce-api and commerce-worker | Buying Premium through payOS, with the two keys below |
| `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | the same payment channel | `npx starci app secret set --env staging/app payos PAYOS_API_KEY PAYOS_CHECKSUM_KEY` | the same |
| `SEPAY_MERCHANT_ID` | my.sepay.vn, the payment gateway | `infra/k3s/values.yaml`, services commerce-api and commerce-worker | Buying Premium through SePay, with the two keys below |
| `SEPAY_IPN_SECRET_KEY`, `SEPAY_SIGNING_SECRET_KEY` | the same payment gateway | `npx starci app secret set --env staging/app sepay SEPAY_IPN_SECRET_KEY SEPAY_SIGNING_SECRET_KEY` | the same |
| `OPENROUTER_API_KEY` | openrouter.ai, Keys | `npx starci app secret set --env staging/app ai OPENROUTER_API_KEY` | AI grading and the coach |

Mail is off on staging on purpose: `MAIL_HOST` and `MAIL_FROM` are stand-ins and are not to be filled, so a trial never writes to a real address. The namespace also closes ports 25, 465 and 587 to the outside.

Until a payment pair is real, buying is closed. After filling, deploy the unit again.

## Public chart settings

| Key | Consumer |
| --- | --- |
| `HOSTNAME` | Network bind address of the Next.js app |
| `POSTGRES_USER` | PostgreSQL initialization role |
| `POSTGRES_DB` | Database created when PostgreSQL first initializes its volume |
| `PGDATA` | PostgreSQL data directory inside the persistent volume |
| `STATICS_BUCKET` | MinIO bucket for this environment's assets |
| `STATICS_PREFIX` | Path the static-assets job mirrors into that bucket |
| `STATICS_PUBLIC` | Anonymous access policy for that prefix |
| `MINIO_IDLE_TIMEOUT` | How long the storage process keeps an idle connection open: longer than the 90 seconds of the ingress |

## Database settings

| Key | Consumer |
| --- | --- |
| `CORE_DB_URL` | Application or migrator URL, granted separately per role |
| `CORE_DB_SCHEMA` | Core schema |
| `CORE_DB_POOL_MAX` | Connection pool size |
| `CORE_DB_ACQUIRE_TIMEOUT` | Connection pool wait |
| `IDENTITY_DB_URL` | Identity API and CLI database connection URL |
| `IDENTITY_DB_APP_PASSWORD` | Identity database bootstrap and grants hook application role password |
| `IDENTITY_DB_READONLY_PASSWORD` | Identity database bootstrap and grants hook read-only role password |
| `IDENTITY_DB_SCHEMA` | Identity schema |
| `IDENTITY_DB_POOL_MAX` | Identity connection pool size |
| `IDENTITY_DB_ACQUIRE_TIMEOUT` | Identity connection pool wait |
| `COMMERCE_DB_URL` | Commerce API, worker, and CLI database connection URL |
| `COMMERCE_DB_APP_PASSWORD` | Commerce database bootstrap and grants hook application role password |
| `COMMERCE_DB_READONLY_PASSWORD` | Commerce database bootstrap and grants hook read-only role password |
| `COMMERCE_DB_SCHEMA` | Commerce schema |
| `COMMERCE_DB_POOL_MAX` | Commerce connection pool size |
| `COMMERCE_DB_ACQUIRE_TIMEOUT` | Commerce connection pool wait |
| `CAREER_DB_URL` | Career API, worker, and CLI database connection URL |
| `CAREER_DB_APP_PASSWORD` | Career database bootstrap and grants hook application role password |
| `CAREER_DB_READONLY_PASSWORD` | Career database bootstrap and grants hook read-only role password |
| `CAREER_DB_SCHEMA` | Career schema |
| `CAREER_DB_POOL_MAX` | Career connection pool size |
| `CAREER_DB_ACQUIRE_TIMEOUT` | Career connection pool wait |
| `BUS_TRANSPORT` | Event bus transport (`nats` or `memory`) |
| `BUS_NATS_SERVERS` | NATS JetStream server list |
| `QUEUE_REDIS_HOST` | BullMQ Redis host |
| `QUEUE_REDIS_PASSWORD` | BullMQ Redis password |
| `AUTH_JWKS_URL` | Commerce API and learning API: the sign-in keys, read from identity-api inside the namespace |
| `CAREER_API_URL` | Learning API: the origin of career-api, asked for the projects and the verified experience of the progress page |
| `AUTH_JWKS_URI` | Career API: the same address |
| `PAYOS_CLIENT_ID` | Commerce API and worker payOS channel client id |
| `SEPAY_MERCHANT_ID` | Commerce API and worker SePay merchant id |
| `HOME` | Writable temporary directory of the migration job |
| `STARCI_DB_ARMED` | Migration job authorization for the cluster database |
| `REGISTRY_BACKUP_PASSWORD` | Backup jobs: bring the sealed copy to the registry |
