#!/usr/bin/env bash
# revoke.sh <staging|prod> <your ssh login on the k3s machine> [--dry-run]
#   charts/starci-next/ci/deploy-access/revoke.sh staging next-app --dry-run
# The way back from grant.sh: ends the deploy login of one unit. Its Linux user, both keys, its kubeconfig and its rights in the cluster go; the namespace
# and everything that runs in it stay. Here it deletes the two sealed files, which open nothing any more: commit that. What grant.sh --harden-ssh changed stays.
set -euo pipefail
[ $# -ge 2 ] || { sed -n '2,3p' "$0" >&2; exit 2; }
name=$1 login=$2
shift 2
dry=''
for flag in "$@"; do case "$flag" in --dry-run) dry=1 ;; *) echo "unknown: $flag" >&2; exit 2 ;; esac; done
case "$name" in staging | prod) ;; *) echo 'the first word is staging or prod' >&2; exit 2 ;; esac
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../../.."
tar -C "$here" -cf - server.sh | ssh "$login" "d=\$(mktemp -d) && tar -xf - -C \"\$d\" && { sudo sh \"\$d/server.sh\" revoke $name $*; s=\$?; rm -rf \"\$d\"; exit \$s; }"
files=(".starcistacks/$name/app/secrets/vps-ci.enc.yaml" ".starcistacks/$name/app/secrets/vps-k3s.enc.yaml")
if [ -n "$dry" ]; then
    echo "here, would: delete ${files[*]}. Nothing was changed." >&2
else
    rm -f "${files[@]}"
    echo "done: commit the deletion of ${files[*]}"
fi
