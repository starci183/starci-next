# starci-next

<!-- >>> starci app sync (managed block; do not edit) >>> -->

[![CI](https://github.com/starci183/starci-next/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/starci183/starci-next/actions/workflows/ci.yml)
[![Codecov](https://codecov.io/gh/starci183/starci-next/branch/main/graph/badge.svg)](https://codecov.io/gh/starci183/starci-next)
[![Quality Gate](https://sonar.starci.org/api/project_badges/measure?project=starci-next&metric=alert_status)](https://sonar.starci.org/dashboard?id=starci-next)
[![Dependabot](https://github.com/starci183/starci-next/actions/workflows/dependabot/dependabot-updates/badge.svg)](https://github.com/starci183/starci-next/actions/workflows/dependabot/dependabot-updates)

<!-- <<< starci app sync <<< -->

One StarCi app: its back end in `be/`, its front end in `fe/`, one install at the root.

## Overview

The app starts with the core api app (`be/apps/core`) and the cli app (`be/apps/cli`) over one primary database, two Next apps (`fe/apps/landing`, the public front door, and `fe/apps/app`, the product) over the shared packages `fe/packages/starci-next-ui` and `fe/packages/starci-next-i18n`.

## Stack

TypeScript everywhere; NestJS in `be/`, Next.js with next-intl in `fe/`; npm with one `package.json` and one lockfile at the root.

## Repository layout

- `be/`: the back end, `be/apps/<app>/src` composes `be/src/features` and `be/src/modules`; its tests live under `be/src/tests`.
- `fe/`: the front end, one Next app per `fe/apps/<app>` and the shared workspace packages under `fe/packages/` (the ui drawings and the next-intl stack both apps call).
- `scripts/`: the app's operational scripts; `hfs.json` declares both sides.

## Status badges

Declare `ci.github.repository` and `ci.github.defaultBranch` in `.starcistacks/application-stacks.yaml` (or set the GitHub `repository` URL in `package.json`), then run `npx starci app sync --write`. Sync inserts a managed badge block after the title; `npx starci app sync --check` verifies it.

## Development

```sh
npm install
npm run typecheck
npm run lint
npm test
npm run build:be
npm run build:fe
```

The core api app reads `PORT`, `HTTP_SECURITY_ALLOWED_ORIGINS` (comma-separated origins allowed to send state-changing browser
requests) and `PRIMARY_DB_URL` at boot; every door is closed until it is marked public or sign-in is designed. The cli app reads
`PRIMARY_DB_URL`; `npm run db:push` applies the SQL migrations of `db/migrations` before the api starts, and
`npm run cli -- seed run` runs the dev seeds of `.starcistacks/dev/app/seeds` (run both from the app root). The product app reads
`NEXT_PUBLIC_SITE_URL`; it calls the back end at `NEXT_PUBLIC_API_URL` (the core api origin, a build argument of the app image); the dev compose stack mirrors production with a Caddy ingress at `http://localhost:3280`. The landing reads `NEXT_PUBLIC_APP_URL` (the product app it hands the reader over to). A missing key stops the process with an error that names it.

Production browser build values live in `.starcistacks/application-stacks.yaml` under `environments.production.deploy.images.*.buildArgs.values`. Replace the placeholder origins for the product's `NEXT_PUBLIC_SITE_URL` and the landing's `NEXT_PUBLIC_APP_URL` with your product app's public origin before building deployment images.

## Work

The product's Work records live in `.starciwork`.
