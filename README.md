# starci-next

<!-- >>> starci managed block >>> -->

[![CI](https://github.com/starci183/starci-next/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/starci183/starci-next/actions/workflows/ci.yml)
[![Codecov](https://codecov.io/gh/starci183/starci-next/branch/main/graph/badge.svg)](https://codecov.io/gh/starci183/starci-next)
[![Quality Gate](https://sonar.starci.org/api/project_badges/measure?project=starci-next&metric=alert_status)](https://sonar.starci.org/dashboard?id=starci-next)
[![Dependabot](https://github.com/starci183/starci-next/actions/workflows/dependabot/dependabot-updates/badge.svg)](https://github.com/starci183/starci-next/actions/workflows/dependabot/dependabot-updates)

<!-- <<< starci managed block <<< -->

One StarCi app: its back end in `be/`, its front end in `fe/`, one install at the root.

## Overview

The app runs four domain APIs (`be/apps/identity-api`, `be/apps/commerce-api`, `be/apps/learning-api`, `be/apps/career-api`), four background workers (`be/apps/identity-worker`, `be/apps/commerce-worker`, `be/apps/learning-worker`, `be/apps/career-worker`), and the unified CLI (`be/apps/cli`), alongside two Next apps (`fe/apps/landing`, the public front door, and `fe/apps/app`, the product) over the shared packages `fe/packages/starci-next-ui` and `fe/packages/starci-next-i18n`.

## Stack

TypeScript everywhere; NestJS in `be/`, Next.js with next-intl in `fe/`; npm with one `package.json` and one lockfile at the root.

## Repository layout

- `be/`: the back end, `be/apps/<app>/src` composes `be/src/features` and `be/src/modules`; its tests live under `be/src/tests`.
- `fe/`: the front end, one Next app per `fe/apps/<app>` and the shared workspace packages under `fe/packages/` (the ui drawings and the next-intl stack both apps call).
- `scripts/`: the app's operational scripts; `hfs.json` declares both sides.

## Development

Install with `npm ci` and run `npx --no-install starci app check`. The [development unit](.starcistacks/dev/app/README.md)
defines the shared stack, ports and seed levels. Its database bootstrap provisions the configured application role
`app_be`. The API and CLI use `CORE_DB_URL`, `CORE_DB_SCHEMA`, `CORE_DB_POOL_MAX` and `CORE_DB_ACQUIRE_TIMEOUT`.
Credentials come from the unit's sealed members. Integration and end-to-end suites run on request only.

The managed scripts are `npm run typecheck` for types, `npm run lint` for static analysis and `npm test` for unit tests.
The stack declaration determines which of these checks run automatically.

Keep the SQL history in `db/migrations/core/`. Add forward migrations with
`npx --no-install starci app db new --database core <kebab-name>`. Preserve the grants and row-level security
policies alongside each table. The migration hook uses `core_migrator`. Only the bootstrap and grants hooks receive
database administrator credentials.

## Hosted environments

[Terraform](terraform/app/README.md) manages the dedicated next-app VM. The [Helm chart](charts/starci-next/values.yaml)
uses one namespace for [staging](.starcistacks/staging/app/README.md) and another for
[production](.starcistacks/prod/app/README.md). The web app reads the public settings of the running unit.
Each unit has its own PostgreSQL and MinIO volumes and its own Redis instance.

The [stack declaration](.starcistacks/application-stacks.yaml) controls deployment. A pending cutover blocks
deployment until the unit has its own credentials and a verified data restore. Keep the existing Swarm services available through the restore rehearsal and the final switch.

## Work

The product's Work lives beside the stacks: `.starcistacks/concepts/` (what the owner ruled and why, catalogued in its README),
`.starcistacks/writing/` (how its agents write lesson content) and `.starcistacks/brand/` (how the app looks and sounds).
`hfs.json` names the project and its sides.
