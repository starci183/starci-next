# starci-next/app - the app Next app (standalone output). The build context is the APP ROOT (the folder holding the one
# package.json and package-lock.json), not this folder:
#
#   docker build -f fe/apps/app/Dockerfile -t starci-next/app:<tag> .
#
# NEXT_PUBLIC_* values are published to every browser by design, so they are the one kind of build argument:
# add `ARG NEXT_PUBLIC_<NAME>` here and pass it with `--build-arg`. It follows the image canon (knowledge/hfs/docker.md) and
# diverges from it nowhere. No secret is built in: credentials are mounted at run time and .dockerignore keeps them out of the
# build context.

FROM node:22.20.0-alpine3.21 AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY fe fe
RUN find fe -type f ! -name package.json -delete

FROM node:22.20.0-alpine3.21 AS build
WORKDIR /app
COPY --from=manifests /app ./
RUN npm ci --ignore-scripts

# The public browser configuration of the environment (deploy.images.app.buildArgs), inlined by next build.
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_STATICS_URL
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_LOCAL_API_URL=
ARG NEXT_PUBLIC_AUTH_GOOGLE=false
ARG NEXT_PUBLIC_AUTH_GITHUB=false
ARG NEXT_PUBLIC_LESSON_AUDIT=false
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_STATICS_URL=$NEXT_PUBLIC_STATICS_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_LOCAL_API_URL=$NEXT_PUBLIC_LOCAL_API_URL
ENV NEXT_PUBLIC_AUTH_GOOGLE=$NEXT_PUBLIC_AUTH_GOOGLE
ENV NEXT_PUBLIC_AUTH_GITHUB=$NEXT_PUBLIC_AUTH_GITHUB
ENV NEXT_PUBLIC_LESSON_AUDIT=$NEXT_PUBLIC_LESSON_AUDIT
ENV NEXT_TELEMETRY_DISABLED=1

COPY turbo.json ./
COPY scripts scripts
COPY fe/tsconfig.json fe/tsconfig.json
COPY fe/packages fe/packages
COPY be/contracts be/contracts
COPY fe/apps/app fe/apps/app
RUN mkdir -p fe/apps/app/public
RUN npm run codegen --silent
RUN node_modules/.bin/turbo run build --filter=@starci-next/app

FROM node:22.20.0-alpine3.21 AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/fe/apps/app/.next/standalone ./
COPY --from=build --chown=node:node /app/fe/apps/app/.next/static ./fe/apps/app/.next/static
COPY --from=build --chown=node:node /app/fe/apps/app/public ./fe/apps/app/public

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "fe/apps/app/server.js"]
