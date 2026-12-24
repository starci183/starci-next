#!/usr/bin/env bash
# grant.sh <staging|prod> <your ssh login on the k3s machine> <public host> <public port> [--dry-run] [--harden-ssh]
#   charts/starci-next/ci/deploy-access/grant.sh staging next-app next.example.org 2222 --dry-run
# Run by the owner, once per unit, from this repository's folder. Your own login must reach the machine and have sudo; the public host and port are
# what GitHub's servers will use to reach the SSH of the same machine.
# It makes two keys (CI, operator), runs server.sh there with their public halves, tries the new login over the public address, and seals the two logins as
# .starcistacks/<unit>/secrets/vps-ci.enc.yaml (CI) and vps-k3s.enc.yaml (deploys from your machine). The private halves exist only in a private temporary
# folder, deleted at the end whatever happens. It prints no secret, commits nothing and touches GitHub nowhere. Run again to replace both keys.
# It stops when the SSH server of the machine takes passwords or root, and names the lines to change; --harden-ssh lets it change them.
# --dry-run looks at the machine and prints what would be done, there and here. The way back is revoke.sh.
set -euo pipefail
umask 077
[ $# -ge 4 ] || { sed -n '2,3p' "$0" >&2; exit 2; }
name=$1 login=$2 host=$3 port=$4
shift 4
dry=''
for flag in "$@"; do case "$flag" in --dry-run) dry=1 ;; --harden-ssh) ;; *) echo "unknown: $flag" >&2; exit 2 ;; esac; done
case "$name" in staging | prod) ;; *) echo 'the first word is staging or prod' >&2; exit 2 ;; esac
[[ $host =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ && $port =~ ^[0-9]{1,5}$ ]] || { echo 'the public address is a host name and a port' >&2; exit 2; }
user=deploy-next-$name
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

for key in ci operator; do ssh-keygen -q -t ed25519 -N '' -C "$key@next-$name" -f "$work/$key"; done
mkdir "$work/send"
cp "$here/server.sh" "$here/deployer.yaml" "$work/ci.pub" "$work/operator.pub" "$work/send/"
tar -C "$work/send" -cf - . | ssh "$login" "d=\$(mktemp -d) && tar -xf - -C \"\$d\" && { sudo sh \"\$d/server.sh\" grant $name $*; s=\$?; rm -rf \"\$d\"; exit \$s; }" > "$work/hostkeys"

if [ -n "$dry" ]; then
    echo "here, would: try the new login over $host:$port, then seal vps-ci.enc.yaml and vps-k3s.enc.yaml of $name/app. Nothing was changed." >&2
    exit 0
fi

# The host keys come over your own login, so they are pinned and not guessed.
awk -v at="[$host]:$port" 'NF >= 2 { print at, $1, $2 }' "$work/hostkeys" > "$work/known"
[ -s "$work/known" ] || { echo 'the machine sent no host key' >&2; exit 1; }
[ "$port" != 22 ] || awk -v at="$host" '{ $1 = at; print }' "$work/known" > "$work/known22"
[ "$port" != 22 ] || mv "$work/known22" "$work/known"
for key in ci operator; do
    ssh -F none -i "$work/$key" -p "$port" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$work/known" -o ConnectTimeout=20 \
        "$user@$host" "env KUBECONFIG=/etc/starci/kube/next-$name.yaml helm list --namespace next-$name >/dev/null" \
        || { echo "the new login ($key) does not work over $host:$port: nothing was sealed" >&2; exit 1; }
done

printf '%s' "$host" > "$work/host"; printf '%s' "$port" > "$work/port"; printf '%s' "$user" > "$work/user"
# A file of an earlier run is replaced whole: adding to it would need the private key it is sealed for.
rm -f ".starcistacks/$name/app/secrets/vps-ci.enc.yaml" ".starcistacks/$name/app/secrets/vps-k3s.enc.yaml"
seal() { npx --no-install starci app secret set --env "$name/app" "$@"; }
seal vps-ci VPS_HOST VPS_PORT VPS_USER VPS_SSH_KEY VPS_KNOWN_HOSTS --from-file VPS_HOST="$work/host" --from-file VPS_PORT="$work/port" --from-file VPS_USER="$work/user" \
    --from-file VPS_SSH_KEY="$work/ci" --from-file VPS_KNOWN_HOSTS="$work/known"
seal vps-k3s VPS_HOST VPS_PORT VPS_USER privateKey knownHosts --from-file VPS_HOST="$work/host" --from-file VPS_PORT="$work/port" --from-file VPS_USER="$work/user" \
    --from-file privateKey="$work/operator" --from-file knownHosts="$work/known"
echo "done: commit .starcistacks/$name/app/secrets/vps-ci.enc.yaml and vps-k3s.enc.yaml"
