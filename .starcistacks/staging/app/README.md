# next-staging on k3s

The staging/app unit runs in namespace next-staging on next-app. The host edge terminates TLS. The private ingress is port 30080.

- https://next.staging.starci.org serves /auth and /graphql/identity via identity-api, /graphql/commerce and /webhooks via commerce-api, /graphql, /graphql/learning, /mcp, /api/lessons and /webhooks/harness-ci via learning-api, /graphql/career, /socket.io, /api/relay and /webhooks/project-ci via career-api, / via app
- https://api.next.staging.starci.org serves the same service paths, /.well-known/jwks.json via identity-api and /probe-sink via career-api
- https://minio.next.staging.starci.org serves only the public statics, the signed avatars and the liveness probe via storage

## Moving the names

`deploy.remote.host` selects the shared Next guest declared by `k3ses.next-app` in [application-stacks.yaml](../../application-stacks.yaml). Staging and production use separate namespaces on this guest.

The Swarm stack next-staging keeps serving the names until `infra/k3s/edge-gateway.stack.yaml` is deployed on the edge. Its routers have a higher priority than the old ones, so deploying it is the switch and `docker stack rm next-staging-edge` is the way back. This machine and CI have no login to the guest yet. The owner makes both with [`charts/starci-next/ci/deploy-access/grant.sh`](../../../charts/starci-next/ci/deploy-access/grant.sh): one Linux user per unit whose rights end at its namespace, sealed as `vps-k3s` (this machine, named by `deploy.remote.sealed`) and `vps-ci` (CI). `charts/starci-next/ci/deploy-access/check.sh` proves from outside, once the port is open, that the machine takes keys only; `charts/starci-next/ci/deploy-access/revoke.sh` takes the logins away. Known limit: both units share one ingress, so the login of staging could publish a route for a production host name. The Swarm stack runs on its own swarm secrets, not on files of this repository.

## Visitor addresses

The rate limit counts per visitor. The host edge names the visitor and drops what a caller claims in `X-Forwarded-For`. The ingress of the guest trusts only the host (`192.168.122.1`), and its service has `externalTrafficPolicy: Local`, or the guest rewrites the sender first. The APIs trust exactly these two proxies.

## Sizes

Both units share 8 GiB. The limits come from the measured use of the previous release (an application process about 115 MiB, the object store about 190 MiB, the database about 40 MiB) with room to grow. Measure again before raising one.

## Images and public files

The chart pulls PostgreSQL and MinIO directly from the StarCi repositories on GHCR. The chart defaults pin `images.db` and `images.storage` by digest. Verify pull access from the node before provisioning. Changing the application tag leaves both images fixed. Development Compose pulls the same digests and uploads its media through `storage-init`.

Use the verified release tag with `image.tag` or its exact `sha-<commit>` candidate image tag. The `static-assets` job resolves the same registry prefix and tag as `cli`. For an explicit digest override set `images.static-assets` to the verified payload reference. The registry pull secret and the namespace's storage credentials must exist before the first data-only install.

After install or upgrade, in both data-only and full modes, the job waits for MinIO and mirrors the packaged public files into the configured bucket and prefix via S3. It adds or overwrites matching keys and leaves other objects intact. Only the configured prefix receives public download access. The job has a five-minute deadline. On failure inspect its status, verify access and repeat the Helm upgrade before switching traffic. Restore user uploads from the environment's own backup.

## First deployment

1. Check the VM state in terraform/app and verify the node, local-path storage and Traefik. Run `charts/starci-next/ci/deploy-access/grant.sh` (above): it makes the namespace and the four database Secrets. Run [`charts/starci-next/ci/deploy-access/pull-login.sh`](../../../charts/starci-next/ci/deploy-access/pull-login.sh) once: it seals the login that fetches the images. The deploy makes the other Secrets (runtime/env/KEYS.md). Keep deployment paused until a dedicated CI identity, pinned host key and the staging-app GitHub Environment are ready. A Swarm login cannot be reused.
2. Deploy a release tag of its own whose unit values say `dataOnly: true` and whose unit declares no `deploy.k3s.preflight`, because its probes ask for the services this tag installs. It goes through the `deploy k3s` workflow like any other: only CI has the age key. Check all database and storage claims. The full chart needs this running database before its pre-upgrade hooks can connect. Keep the superuser out of the application and migration jobs.
3. Back up the corresponding Swarm database and object store. Restore to an isolated volume in the same environment, compare counts and object checksums and verify the migration ledger. Keep the original stack and volumes intact.
4. Upgrade under the release tag with dataOnly=false. Ordered hooks bootstrap the configured roles, adopt pending history and migrate the four databases, each as its own migrator, then refresh grants before serving. app_be remains the application role. Check all workloads, ingress paths and the HTTP probes of the unit. Promote only the verified image digests after staging passes.
5. Switch the edge only after the owner approves the cutover and a restore rehearsal succeeds. Freeze writes while reconciling the final delta. On failure leave traffic on the previous deployment. A Helm rollback cannot undo a database migration.
