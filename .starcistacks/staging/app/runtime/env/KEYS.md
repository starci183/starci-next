# next-staging configuration

The service and job keys below are namespace-local Kubernetes Secrets. Provision them before the chart upgrade. No credential is embedded in the values file.

- db-app holds CORE_DB_URL
- auth holds AUTH_JWT_PRIVATE_KEY
- google holds GOOGLE_CLIENT_SECRET
- storage holds STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY
- github holds GITHUB_CLIENT_SECRET
- relay holds RELAY_MANIFEST_SIGNING_KEY
- mail holds MAIL_PASSWORD
- db-admin holds POSTGRES_PASSWORD
- db-migrate holds CORE_DB_URL
- db-bootstrap holds DATABASE_URL (postgres on the same database as db-migrate), CORE_DB_APP_PASSWORD (matches db-app), CORE_DB_READONLY_PASSWORD, IDENTITY_DB_APP_PASSWORD, IDENTITY_DB_READONLY_PASSWORD, COMMERCE_DB_APP_PASSWORD, COMMERCE_DB_READONLY_PASSWORD, CAREER_DB_APP_PASSWORD, and CAREER_DB_READONLY_PASSWORD. Only the bootstrap and grants hooks receive it.
- registry-deploy holds .dockerconfigjson

The API uses CORE_DB_URL as app_be, the migration hook as core_migrator. The schema and pool settings are CORE_DB_SCHEMA, CORE_DB_POOL_MAX and CORE_DB_ACQUIRE_TIMEOUT. The only credential mounted on the database server is POSTGRES_PASSWORD. MinIO and the static-assets job use MINIO_ROOT_USER_FILE and MINIO_ROOT_PASSWORD_FILE from the same namespace-local storage mount. Only statics/ is public. Retain the previous Swarm identities solely for rollback until the owner retires them.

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
| `HOME` | Writable temporary directory of the migration job |
| `STARCI_DB_ARMED` | Migration job authorization for the cluster database |
