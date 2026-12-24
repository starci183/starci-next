# Development stack

The development stack is native-process: Docker Compose runs only the infrastructure (the app's own PostgreSQL (the db image: postgres, pgvector and pgmq), Redis, NATS, Qdrant, the Mailpit mail sink, the object store and the Caddy dev ingress), and the four APIs (identity-api `:3206`, commerce-api `:3203`, learning-api `:3204`, career-api `:3205`), the three workers, the product app (`:3200`) and the landing (`:3202`) run as processes on the host, started by `starci app stack up`. Open the product on the app origin (`http://localhost:3200`, or the tunnel host `https://starci-next-app-dev.starci.org`): the browser calls the API origin directly with credentials (`NEXT_PUBLIC_API_URL`, and `NEXT_PUBLIC_LOCAL_API_URL` = the ingress `http://localhost:3280` when the app is opened on localhost). The ingress routes each API path to the service that owns it (`/auth/*`, `/graphql/<service>`, `/webhooks/*`, `/mcp`, `/socket.io/*`, `/api/relay/*`) and every other path to the app (`infra/compose/Caddyfile`). Each process also answers on its own loopback port, for webhook simulations and tests. Mails land in Mailpit at `http://localhost:3292`. Trust authentication is gone: the database has the sealed superuser password and the environment's own role, on loopback only.

What runs is the `local` block of `environments.dev/app` in `.starcistacks/application-stacks.yaml` and `.starcistacks/dev/app/infra/compose/compose.yaml` (PROJECT-STACKS-6). The stack installs and builds the project, starts its infrastructure, configures the database roles, migrates the database, loads the pinned content and dev demo fixtures, then starts the native processes. The process declarations name the sealed members each receives through a `<KEY>_FILE` setting.

## Database and public media

Keep `learning-api` first in the dev process list. The seed command inherits its environment and uses the restricted `app_be` login for the core tables with row security enabled. The identity, commerce and career processes each bind their own database in `local.processes[].database`. The stack supplies their app login through the matching `<NAME>_DB_URL_FILE` at startup.

Compose pulls the same StarCi PostgreSQL and MinIO digests as the Helm chart. PostgreSQL keeps `db-data` and MinIO keeps `storage-data`. A healthy storage service means the S3 endpoint is ready.

The harness runs `storage-init` once after storage becomes healthy. The job reads the storage grant and the repository's `statics/` mount in read-only mode. It copies only supported image and video files into temporary memory, hashes that snapshot and skips the upload when the bucket already records that digest. A successful mirror updates the bucket's statics digest marker and grants anonymous downloads on `statics/` only. Existing objects are retained. A failed mirror leaves the prior digest in place for the next attempt.

The job exits after publishing. It has no public port or persistent volume and does not appear among the long-running services. If it fails, verify the storage grant and access to the development bucket, then repeat `starci app stack up --env dev/app --execute`.

## Stack commands

| Command | Operation |
| --- | --- |
| prepare | `starci app stack prepare --env dev/app --execute`: opens the sealed custody and runs the setup steps (codegen, package and core builds). |
| doctor | `starci app stack doctor --env dev/app`: read-only table of host prerequisites, custody, compose render and ports. |
| up | `starci app stack up --env dev/app --execute`: prepare, then the compose infrastructure, the database role, migrations, the seed levels, the native processes and readiness; prints the origins. |
| status | `starci app stack status --env dev/app`: desired against running and every readiness probe. |
| logs | `starci app stack logs --env dev/app --service learning-api` (any process of the stack: an API, a worker, app, landing, or db, redis, nats, qdrant, mail, ingress): bounded and redacted; never prints credentials. |
| down | `starci app stack down --env dev/app --execute`: ends the native processes and stops the compose project; volumes and sealed values stay. |
| verification | `starci app stack verify --env dev/app`: the API `/health/live` and `/health/ready` probes, the auth door on identity-api (a signed-out `GET /auth/session` answers 401) and the JWKS (`/auth/jwks`), then `npm run lint` from the app root. |

Keep real sealed members under `.starcistacks/dev/app/secrets/*.enc`, add them to the manifest after sealing and inventory their key names in the environment record. The scaffold creates no fake secret or successful proof.

## Public hosts (the dev tunnel)

`the dev tunnel declaration` publishes the stack on the machine's `nivo-dev` Cloudflare tunnel; `up --execute` writes the ingress rules into `~/.cloudflared/nivo-dev.yml` and makes the DNS records. If it says the connector must be restarted, restart it (`nivo-dev.cmd`).

| Host | Reaches |
| --- | --- |
| `https://starci-next-app-dev.starci.org` | the ingress (`:3280`): `/auth/*`, `/graphql/*`, `/webhooks/*`, `/mcp`, `/socket.io/*`, `/api/relay/*` to the owning API, the rest to the app; the one origin of the browser and its host-only session cookie |
| `https://starci-next-api-dev.starci.org` | the ingress again: the MCP endpoint `/mcp` shown on `/connect` and the learner CLI (`STARCI_NEXT_URL`) |
| `https://starci-next-dev.starci.org` | the landing (`:3202`) |
| `https://starci-next-gallery-dev.starci.org` | the screenshot gallery (`:3250`) |


## Signing in (the app-owned auth)

identity-api signs its own access tokens (passport kit, sealed `AUTH_JWT_PRIVATE_KEY` of member `auth`) and serves the JWKS; there is no external identity provider. Sign-up and password reset send an emailed link to Mailpit.

1. Open `http://localhost:3280/sign-in` (or any protected page: a signed-out read sends you there with `returnTo`).
2. Choose "Đăng ký", enter an email and a password of 8 to 72 characters, accept the terms and submit.
3. Open Mailpit at `http://localhost:3292`, open the newest mail to that address and open its link (`/auth/confirm?token=…`, which lands on `/sign-in/confirm`).
4. The page says the email is confirmed; sign in with the email and password. A forgotten password goes the same way: "Quên mật khẩu?" sends a link to `/sign-in/reset`.

## Dự án: chạy trên máy học viên

The learner CLI runs a project's tests on the learner's own machine and relays the results as practice ("Đang luyện"). career-api signs every manifest, so the dev career-api needs a key pair that outlives its process:

1. Once per machine: `node scripts/integration/relay-manifest-key.mts` (writes `manifest-signing.pem` and `manifest-public.pem` into `<stack data>/relay-dev/`; never overwrites). Then `starci app stack up --env dev/app --execute` (or restart career-api) so it reads `RELAY_MANIFEST_SIGNING_KEY_FILE`.
2. In the learner's shell: `export STARCI_NEXT_URL=http://localhost:3280 STARCI_NEXT_MANIFEST_KEY="$(cat <stack data>/relay-dev/manifest-public.pem)"`.
   To reach the stack from another machine, point the CLI at the tunnel instead: `export STARCI_NEXT_URL=https://starci-next-api-dev.starci.org` (or `npx @starci/next` with that variable set); the pairing page is then `https://starci-next-app-dev.starci.org/devices`. The manifest key is the same file.
3. `starci-next login` pairs the machine (confirm the code at `/devices`), `starci-next init --from <starci-next-seed-standard checkout> --project <project id>` copies the kit, `starci-next run <milestone>` runs `test.command` of the project file in the kit's own `starci` folder, reads the JUnit XML for tests tagged `[concept]` and posts one result per concept. Open the project page to see "Đang luyện".

## Thử Premium

In dev the SePay and payOS secrets are sandbox placeholders, so a real gateway can never call back. `scripts/integration/simulate-sepay-ipn.mts` stands in for SePay: it posts the paid-order IPN the gateway would post to commerce-api's webhook door (`POST http://localhost:3203/webhooks/sepay`, authenticated by the `x-secret-key` header the sepay client compares with the IPN secret key; amount = the order's amount).

1. Sign in (see "Signing in"), open the Premium page and click "Tiếp tục thanh toán". The redirect to `pay.sepay.vn` fails (sandbox placeholder merchant); that is expected. The order stays `verifying`.
2. From the repo root run `node scripts/integration/simulate-sepay-ipn.mts`. It picks the newest pending sepay order in the dev database; `--order-id <uuid>` (the id `startPremiumCheckout` returned) or `--order-code <SE-n>` names one.
3. `/premium/result` turns `active` within a few seconds, `myPremium.isPremium` is true and the locked lesson phases open.

The script reads the IPN secret through `npx starci app secret get --env dev/app sepay SEPAY_IPN_SECRET_KEY --to-file` and the dev database URL the stack materialized beside it (never printed), and refuses anything but a loopback API (a 200 or 204 answer counts as accepted; `--core` still defaults to the old port `3201`, so pass `--core http://localhost:3203`), the dev custody and a loopback database. commerce-api must be running (`starci app stack status --env dev/app`). payOS has no simulator; start checkout on the sepay rail.

## Lessons content

The seed level holds the seven V2 concept lessons of starci-lab/data at commit 231d8cc57 (`seeds/data/primary-lessons.json`, folders 0 to 6), so the dev app lists and opens them after `up`. To import more concepts from a local checkout of that repository, run the cli app with the same database connection: `cli lessons import --dir <checkout>/concepts --ref <commit> [--only <folder>,<folder>]`. It logs one line per folder (counts, version and hashes, never an answer), leaves an identical version alone, refuses other bytes under a stored version and keeps the live version when a folder fails.

## The migrations and the loader

The harness applies `db/migrations/core/` through `db migrate` and loads the pinned content through `cli data database`. The three demo documents in `seeds/data/` hold the welcome note, lessons and review decks. The dev seed step validates each document before it calls `scripts/integration/dev-seed.mts`. That command uses the app connection on the stack's loopback port and checks row security before writing. The harness records each successful upsert and skips unchanged documents.

## Gallery seed (states one fresh learner cannot reach)

`node scripts/integration/gallery-seed.mts [--hold] [--only <key>,...] [--out <dir>]` puts the running dev stack into the gallery states that need history, a paired machine or a role, with real data and through the APIs' own doors: sign-up and sign-in with the mail-sink code, the relay pairing doors, the device socket and the `relayCheck*` uploads, the `review*` mutations, the career doors, `createProject`; Premium and the sample experience items go through the cli app's dev-only `entitlement dev-grant` and `career seed` (the script sets their dev switches for that child only). The script and `scripts/integration/gallery-capture.mts` still call the one port `3201` of the old core, which no process serves, so both wait for repair. It refuses anything but the loopback API, mail sink and database and the dev custody, and is safe to re-run (learners are reused, a re-paired device replaces the old one, the manifest is merged). Learners are `gallery-<key>@example.test`, a random password each, kept in the states folder; it writes a Playwright storage state per learner and a manifest into the gitignored `.tmp-*` states folder. `scripts/integration/gallery-capture.mts` reads that manifest and shoots the named screens as those learners.

A device is online only while its socket is open: run the seed with `--hold` (it stays in the foreground until Ctrl+C) and capture meanwhile. `review/session-conflict` is done by the capture itself: it flips the first card, runs `node scripts/integration/gallery-seed.mts --grade-elsewhere` (a second session grades that card "good") and then grades "Lại" in the browser; each run uses up one card of the 30 the learner holds. `/incidents` shows an authored row because the dev learning-api declares `INCIDENT_AUTHORED` (production declares none); the stack must be restarted once for it.
