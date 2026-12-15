# next-staging on k3s

The staging/app unit runs in namespace next-staging on next-app. The host edge terminates TLS. The private ingress is port 30080.

- https://next.staging.starci.org serves /api via core, /socket.io via core, /graphql via core, /mcp via core, / via app
- https://api.next.staging.starci.org serves / via core
- https://minio.next.staging.starci.org serves / via storage

## Cutover guard

`deploy.remote.host` selects the shared Next guest declared by `k3ses.next-app` in [application-stacks.yaml](../../application-stacks.yaml). Staging and production use separate namespaces on this guest. Changing the alias leaves the sealed login and the public route unchanged.

While cutover is pending, `vps` and `vps-ci` still belong to the live Swarm. Never use them to deploy the chart. Replace both sealed transports and confirm the VM recipient, SSH fingerprints and dedicated CI permissions. Retire the listed legacy members or keys only after verifying the restore and preserving rollback access. After verifying the prerequisites, remove the cutover block for this unit in a reviewed commit to enable the deployment. Expiry blocks checks and does not enable deployment. Keep the public route unchanged through staging verification.

## First deployment

1. Check the VM state in terraform/app and verify the node, local-path storage and Traefik. Create the namespace and provision the keys in runtime/env/KEYS.md. Keep deployment paused until a dedicated CI identity, pinned host key and the staging-app GitHub Environment are ready. A Swarm login cannot be reused.
2. Install the chart with dataOnly=true, the unit values and a verified release image tag. Check all database and storage claims. The full chart needs this running database before its pre-upgrade hooks can connect. Keep the superuser out of the application and migration jobs.
3. Back up the corresponding Swarm database and object store. Restore to an isolated volume in the same environment, compare counts and object checksums and verify the migration ledger. Keep the original stack and volumes intact.
4. Upgrade under the release tag with dataOnly=false. Ordered hooks bootstrap the configured roles, adopt pending history and migrate core as core_migrator, then refresh grants before serving. app_be remains the application role. Check all workloads, ingress paths and the HTTP probes of the unit. Promote only the verified image digests after staging passes.
5. Switch the edge only after the owner approves the cutover and a restore rehearsal succeeds. Freeze writes while reconciling the final delta. On failure leave traffic on the previous deployment. A Helm rollback cannot undo a database migration.
