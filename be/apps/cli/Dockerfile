# starci-next/cli - the cli command app: every one-off action (data import, career seed, entitlement grant, mcp reindex) is one command of this
# image, run with the command as its arguments, e.g. `docker run --rm starci-next/cli:<tag> data database describe`. The build context is
# the APP ROOT (the folder holding the one package.json and package-lock.json), not this folder:
#
#   docker build -f be/apps/cli/Dockerfile -t starci-next/cli:<tag> .
#
# It follows the image canon (knowledge/hfs/docker.md) and diverges from it nowhere. No secret is built in: credentials are
# mounted at run time and .dockerignore keeps them out of the build context.

FROM node:22.20.0-alpine3.21 AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY fe fe
RUN find fe -type f ! -name package.json -delete

FROM node:22.20.0-alpine3.21 AS build
WORKDIR /app
COPY --from=manifests /app ./
COPY hfs.json hfs.json
COPY turbo.json ./
COPY statics/brand statics/brand
RUN npm ci --ignore-scripts

# build:be runs build:modules first for the shared UI and i18n workspaces.
COPY fe/tsconfig.json fe/tsconfig.json
COPY fe/packages fe/packages
COPY be/tsconfig.json be/tsconfig.build.json be/
COPY be/src be/src
COPY be/apps/cli be/apps/cli
RUN npm run build:be

FROM node:22.20.0-alpine3.21 AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=manifests /app ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY --from=build /app/be/dist be/dist

USER node
HEALTHCHECK NONE
ENTRYPOINT ["node", "be/dist/apps/cli/src/main.js"]
CMD ["--help"]
