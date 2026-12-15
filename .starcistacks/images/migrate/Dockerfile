FROM node:22.20.0-alpine3.22@sha256:dbcedd8aeab47fbc0f4dd4bffa55b7c3c729a707875968d467aaaea42d6225af AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY fe fe
RUN find fe -type f ! -name package.json -delete

FROM node:22.20.0-alpine3.22@sha256:dbcedd8aeab47fbc0f4dd4bffa55b7c3c729a707875968d467aaaea42d6225af AS build
WORKDIR /app
COPY --from=manifests /app ./
RUN npm ci --ignore-scripts --omit=optional --no-audit --no-fund
# the closure of the starci CLI: starci-harness and every package its dependencies resolve to (node's lookup, nearest node_modules first), copied with their paths
RUN node -e 'const fs = require("fs"), path = require("path"); const root = "/app", out = "/out", seen = new Set(); \
const find = (name, from) => { for (let dir = from; dir.startsWith(root); dir = path.dirname(dir)) { const candidate = path.join(dir, "node_modules", name); if (fs.existsSync(path.join(candidate, "package.json"))) return candidate; if (dir === root) break } return undefined }; \
const walk = (name, from) => { const found = find(name, from); if (found === undefined || seen.has(found)) return; seen.add(found); const manifest = JSON.parse(fs.readFileSync(path.join(found, "package.json"), "utf8")); for (const dependency of Object.keys(manifest.dependencies ?? {})) walk(dependency, found) }; \
walk("starci-harness", root); if (!seen.size) throw new Error("starci-harness is not installed"); for (const dir of seen) fs.cpSync(dir, path.join(out, path.relative(root, dir)), { recursive: true })' \
    && mkdir -p /out/node_modules/.bin \
    && ln -s ../starci-harness/dist/main.js /out/node_modules/.bin/starci

FROM node:22.20.0-alpine3.22@sha256:dbcedd8aeab47fbc0f4dd4bffa55b7c3c729a707875968d467aaaea42d6225af AS runtime
WORKDIR /app
ENV NODE_ENV=production NPM_CONFIG_UPDATE_NOTIFIER=false
# psql of PostgreSQL 17, the database's own major version (the db image is postgres 17)
RUN apk add --no-cache postgresql17-client
COPY --from=build --chown=node:node /out/node_modules node_modules
COPY --chown=node:node hfs.json ./
COPY --chown=node:node .starcistacks/application-stacks.yaml .starcistacks/application-stacks.yaml
COPY --chown=node:node db db
USER node
CMD ["npx", "--no-install", "starci", "app", "db", "migrate", "--db-url-env", "DATABASE_URL", "--execute"]
