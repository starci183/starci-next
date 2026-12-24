# starci-next/learning-worker - the learning background worker app (no HTTP listener). The build context is the APP ROOT (the
# folder holding the one package.json and package-lock.json), not this folder:
#
#   docker build -f be/apps/learning-worker/Dockerfile -t starci-next/learning-worker:<tag> .
#
# It follows the image canon (knowledge/hfs/docker.md) and diverges from it nowhere. No secret is built in: credentials are
# mounted at run time and .dockerignore keeps them out of the build context.

FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875 AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY fe fe
RUN find fe -type f ! -name package.json -delete

FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875 AS build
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
COPY be/apps/learning-worker be/apps/learning-worker
RUN npm run build:be

FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875 AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=manifests /app ./
# The root package only: the front end's workspaces and what they need (next, mermaid, media players) stay out of a back-end image.
RUN npm ci --omit=dev --workspaces=false --ignore-scripts && npm cache clean --force

COPY --from=build /app/be/dist be/dist

USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD ["node", "-e", "const fs=require('node:fs');const args=fs.readFileSync('/proc/1/cmdline','utf8').split(String.fromCharCode(0));process.exit(args.includes('be/dist/apps/learning-worker/src/main.js')?0:1)"]
CMD ["node", "be/dist/apps/learning-worker/src/main.js"]
