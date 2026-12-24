# starci-next/landing - the landing Next app (standalone output). The build context is the APP ROOT (the folder holding the one
# package.json and package-lock.json), not this folder:
#
#   docker build -f fe/apps/landing/Dockerfile -t starci-next/landing:<tag> .
#
# NEXT_PUBLIC_* values are published to every browser by design, so they are the one kind of build argument:
# add `ARG NEXT_PUBLIC_<NAME>` here and pass it with `--build-arg`. It follows the image canon (knowledge/hfs/docker.md) and
# diverges from it nowhere. No secret is built in: credentials are mounted at run time and .dockerignore keeps them out of the
# build context.

FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875 AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY fe fe
RUN find fe -type f ! -name package.json -delete

FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875 AS build
WORKDIR /app
COPY --from=manifests /app ./
COPY hfs.json hfs.json
COPY statics/brand statics/brand
RUN npm ci --ignore-scripts

# The public browser configuration, inlined by next build. The landing has no deployed environment yet (no host is declared), so its image
# defaults to the production origins; a deploy that declares it passes its own values with --build-arg.
ARG NEXT_PUBLIC_APP_URL=https://next.starci.org
ARG NEXT_PUBLIC_STATICS_URL=https://minio.next.starci.org/starci-next-production/statics
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_STATICS_URL=$NEXT_PUBLIC_STATICS_URL
ENV NEXT_TELEMETRY_DISABLED=1

COPY turbo.json ./
COPY scripts scripts
COPY fe/tsconfig.json fe/tsconfig.json
COPY fe/packages fe/packages
COPY fe/apps/landing fe/apps/landing
# globals.css imports the product app's brand tokens (fe/apps/app/src/modules/brand/brand.css); that one file, not the app.
COPY fe/apps/app/src/modules/brand/brand.css fe/apps/app/src/modules/brand/brand.css
RUN mkdir -p fe/apps/landing/public
RUN npm run codegen --silent
RUN node_modules/.bin/turbo run build --filter=@starci-next/landing

FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875 AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/fe/apps/landing/.next/standalone ./
COPY --from=build --chown=node:node /app/fe/apps/landing/.next/static ./fe/apps/landing/.next/static
COPY --from=build --chown=node:node /app/fe/apps/landing/public ./fe/apps/landing/public
# Idle connections outlast the ingress, and a stop ends with the last answer.
COPY --chown=node:node scripts/next-keep-alive.mts ./next-keep-alive.mts
# Node loads the file above before Next's server; whoever sets NODE_OPTIONS from outside has to repeat this value.
ENV NODE_OPTIONS=--import=/app/next-keep-alive.mts

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health/live').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "fe/apps/landing/server.js"]
