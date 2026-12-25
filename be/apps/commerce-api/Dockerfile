# starci-next/commerce-api - the commerce microservice api app. The build context is the APP ROOT (the folder holding
# the one package.json and package-lock.json), not this folder:
#
#   docker build -f be/apps/commerce-api/Dockerfile -t starci-next/commerce-api:<tag> .
#
# It follows the image canon (knowledge/hfs/docker.md) and diverges from it nowhere. No secret is built in: credentials
# are mounted at run time and .dockerignore keeps them out of the build context.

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
COPY be/apps/commerce-api be/apps/commerce-api
RUN npm run build:be

FROM node:22.20.0-alpine3.21@sha256:f40aebdd0c1959821ab6d72daecafb2cd1d4c9a958e9952c1d71b84d4458f875 AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3202

COPY --from=manifests /app ./
# The root package only: the front end's workspaces and what they need (next, mermaid, media players) stay out of a back-end image.
RUN npm ci --omit=dev --workspaces=false --ignore-scripts && npm cache clean --force

COPY --from=build /app/be/dist be/dist

USER node
EXPOSE 3202
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "be/dist/apps/commerce-api/src/main.js"]
