# The StarCi mc image includes /bin/sh and runs as uid 10001.
FROM ghcr.io/starci183/mc@sha256:b5973039c37158ff8157fae942f4a5854ca34558c3eed91bac9ca3b66a8d14bd
COPY --chown=10001:10001 statics/ /statics/
USER 10001:10001
