# starci-next/cli - the unified ops CLI image (migrations, queue maintenance, data import, career seed, entitlement grant, mcp reindex).
# The build context is the APP ROOT (the folder holding the one package.json and package-lock.json), not this folder:
#
#   docker build -f be/apps/cli/Dockerfile -t starci-next/cli:<tag> .
#
# Carries postgresql17-client, the pinned starci-harness CLI closure, hfs.json, .starcistacks/application-stacks.yaml,
# db/ migrations, and compiled be/dist. No secret is built in: credentials are mounted at run time and .dockerignore
# keeps them out of the build context.

FROM node:22.20.0-alpine3.22@sha256:dbcedd8aeab47fbc0f4dd4bffa55b7c3c729a707875968d467aaaea42d6225af AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY fe fe
RUN find fe -type f ! -name package.json -delete

FROM node:22.20.0-alpine3.22@sha256:dbcedd8aeab47fbc0f4dd4bffa55b7c3c729a707875968d467aaaea42d6225af AS build
WORKDIR /app
COPY --from=manifests /app ./
COPY hfs.json hfs.json
COPY turbo.json ./
COPY statics/brand statics/brand
RUN npm ci --ignore-scripts

# Extract the starci-harness CLI closure so migrate hooks and ops commands can invoke `npx --no-install starci`.
RUN node -e 'const fs = require("fs"), path = require("path"); const root = "/app", out = "/starci-out", seen = new Set(); \
const find = (name, from) => { for (let dir = from; dir.startsWith(root); dir = path.dirname(dir)) { const candidate = path.join(dir, "node_modules", name); if (fs.existsSync(path.join(candidate, "package.json"))) return candidate; if (dir === root) break } return undefined }; \
const walk = (name, from) => { const found = find(name, from); if (found === undefined || seen.has(found)) return; seen.add(found); const manifest = JSON.parse(fs.readFileSync(path.join(found, "package.json"), "utf8")); for (const dependency of Object.keys(manifest.dependencies ?? {})) walk(dependency, found) }; \
walk("starci-harness", root); if (!seen.size) throw new Error("starci-harness is not installed"); for (const dir of seen) fs.cpSync(dir, path.join(out, path.relative(root, dir)), { recursive: true })' \
    && mkdir -p /starci-out/node_modules/.bin \
    && ln -s ../starci-harness/dist/main.js /starci-out/node_modules/.bin/starci

# build:be runs build:modules first for the shared UI and i18n workspaces.
COPY fe/tsconfig.json fe/tsconfig.json
COPY fe/packages fe/packages
COPY be/tsconfig.json be/tsconfig.build.json be/
COPY be/src be/src
COPY be/apps/cli be/apps/cli
RUN npm run build:be

FROM node:22.20.0-alpine3.22@sha256:dbcedd8aeab47fbc0f4dd4bffa55b7c3c729a707875968d467aaaea42d6225af AS runtime
WORKDIR /app
ENV NODE_ENV=production NPM_CONFIG_UPDATE_NOTIFIER=false

# psql of PostgreSQL 17, matching the pinned PostgreSQL 17 database image.
RUN apk add --no-cache postgresql17-client

COPY --from=manifests /app ./
# The root package only: the front end's workspaces and what they need (next, mermaid, media players) stay out of a back-end image.
RUN npm ci --omit=dev --workspaces=false --ignore-scripts && npm cache clean --force
COPY --from=build --chown=node:node /starci-out/node_modules node_modules

COPY --from=build --chown=node:node /app/be/dist be/dist
COPY --chown=node:node hfs.json ./
COPY --chown=node:node db db

USER node
HEALTHCHECK NONE
ENTRYPOINT ["node", "be/dist/apps/cli/src/main.js"]
CMD ["--help"]
