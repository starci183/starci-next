# Build from the repository root with docker build -f fe/apps/app/Dockerfile -t starci-next/app:local .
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

# The locale layout reads each public origin at request time.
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

FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875 AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/fe/apps/app/.next/standalone ./
COPY --from=build --chown=node:node /app/fe/apps/app/.next/static ./fe/apps/app/.next/static
COPY --from=build --chown=node:node /app/fe/apps/app/public ./fe/apps/app/public
# Idle connections outlast the ingress, and a stop ends with the last answer.
COPY --chown=node:node scripts/next-keep-alive.mts ./next-keep-alive.mts
# Node loads the file above before Next's server; whoever sets NODE_OPTIONS from outside has to repeat this value.
ENV NODE_OPTIONS=--import=/app/next-keep-alive.mts

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "fe/apps/app/server.js"]
