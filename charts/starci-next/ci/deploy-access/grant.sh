#!/usr/bin/env bash
# grant.sh <staging|prod> <ssh name of the k3s machine> <public host> <public port> [--dry-run] [--harden-ssh]
#   charts/starci-next/ci/deploy-access/grant.sh staging next-app deploy.example.org 2222 --harden-ssh --dry-run
# Run by the owner, once per unit, from this repository's folder, BEFORE any port of the machine is opened to the internet. The ssh name is the way you get in
# today: a name of your ssh config, through another machine if need be. The public host and port are only written into the sealed files; they need not answer yet.
# It makes two keys (CI, operator), runs server.sh there with their public halves, tries both keys through your own way in, and seals the two logins as
# .starcistacks/<unit>/secrets/vps-ci.enc.yaml (CI) and vps-k3s.enc.yaml (deploys from your machine). The private halves exist only in a private temporary
# folder, deleted at the end whatever happens. It prints no secret, commits nothing and touches GitHub nowhere. Run again to replace both keys.
# On the machine it also makes the four database Secrets of the unit, random and seen by nobody, unless they exist (server.sh says more).
# It stops when the SSH server of the machine takes passwords or root, and names the lines to change; --harden-ssh lets it change them.
# --dry-run looks at the machine and prints what would be done, there and here. After the port is open: check.sh. The way back: revoke.sh.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
. "$here/lib.sh"
[ $# -ge 4 ] || { sed -n '2,3p' "$0" >&2; exit 2; }
name=$1 login=$2 host=$3 port=$4
shift 4
dry=''
for flag in "$@"; do case "$flag" in --dry-run) dry=1 ;; --harden-ssh) ;; *) echo "unknown: $flag" >&2; exit 2 ;; esac; done
unit_word "$name"
[[ $host =~ ^[A-Za-z0-9][A-Za-z0-9.-]*$ && $port =~ ^[0-9]{1,5}$ ]] || { echo 'the public address is a host name and a port' >&2; exit 2; }
cd "$here/../../../.."
need ssh ssh-keygen tar awk node npx sops
need_starci
user=deploy-next-$name
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

for key in ci operator; do ssh-keygen -q -t ed25519 -N '' -C "$key@next-$name" -f "$work/$key"; done
mkdir "$work/send"
cp "$here/server.sh" "$here/deployer.yaml" "$work/ci.pub" "$work/operator.pub" "$work/send/"
on_server "$login" "$work/send" grant "$name" "$@" > "$work/hostkeys"

if [ -n "$dry" ]; then
    echo "here, would: try both keys through \"$login\", then seal vps-ci.enc.yaml and vps-k3s.enc.yaml of $name/app for $host:$port. Nothing was changed." >&2
    exit 0
fi

# The host keys come over your own login, so they are pinned and not guessed: once under the public address, once under the name used for the test below.
known_as() { awk -v at="$1" 'NF >= 2 { print at, $1, $2 }' "$work/hostkeys"; }
if [ "$port" = 22 ]; then known_as "$host" > "$work/known"; else known_as "[$host]:$port" > "$work/known"; fi
[ -s "$work/known" ] || { echo 'the machine sent no host key' >&2; exit 1; }
known_as "next-$name" > "$work/known-inside"
for key in ci operator; do
    ssh -F none -i "$work/$key" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$work/known-inside" -o ConnectTimeout=20 \
        -o ProxyCommand="ssh -o BatchMode=yes -W 127.0.0.1:22 $login" "$user@next-$name" "env KUBECONFIG=/etc/starci/kube/next-$name.yaml helm list --namespace next-$name >/dev/null" \
        || { echo "the new login ($key) does not get into the machine: nothing was sealed" >&2; exit 1; }
done

printf '%s' "$host" > "$work/host"; printf '%s' "$port" > "$work/port"; printf '%s' "$user" > "$work/user"
# A file of an earlier run is replaced whole: adding to it would need the private key it is sealed for.
rm -f ".starcistacks/$name/app/secrets/vps-ci.enc.yaml" ".starcistacks/$name/app/secrets/vps-k3s.enc.yaml"
seal() { npx --no-install starci app secret set --env "$name/app" "$@"; }
seal vps-ci VPS_HOST VPS_PORT VPS_USER VPS_SSH_KEY VPS_KNOWN_HOSTS --from-file VPS_HOST="$work/host" --from-file VPS_PORT="$work/port" --from-file VPS_USER="$work/user" \
    --from-file VPS_SSH_KEY="$work/ci" --from-file VPS_KNOWN_HOSTS="$work/known"
seal vps-k3s VPS_HOST VPS_PORT VPS_USER privateKey knownHosts --from-file VPS_HOST="$work/host" --from-file VPS_PORT="$work/port" --from-file VPS_USER="$work/user" \
    --from-file privateKey="$work/operator" --from-file knownHosts="$work/known"
echo "done: both keys work. Open the port now, run check.sh $name $login $host $port, then commit .starcistacks/$name/app/secrets/vps-ci.enc.yaml and vps-k3s.enc.yaml"
