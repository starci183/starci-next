#!/usr/bin/env bash
# check.sh <staging|prod> <ssh name of the k3s machine> <public host> <public port>
#   charts/starci-next/ci/deploy-access/check.sh staging next-app deploy.example.org 2222
# After grant.sh, once the public port leads to the machine: asks the machine, over your own way in, whether it takes passwords or root; then comes in from
# outside, over the public address, with the new key from the sealed file. Every line must say PASS, or the exit code is 1: close the port again. Changes nothing.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
. "$here/lib.sh"
[ $# -eq 4 ] || { sed -n '2,3p' "$0" >&2; exit 2; }
name=$1 login=$2 host=$3 port=$4
unit_word "$name"
cd "$here/../../../.."
need ssh tar awk node npx sops
need_starci
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
red=0
tell() { if [ "$1" = 0 ]; then echo "PASS  $2"; else echo "FAIL  $2"; red=1; fi; }

mkdir "$work/send"
cp "$here/server.sh" "$work/send/"
s=0; on_server "$login" "$work/send" check "$name" > "$work/hostkeys" || s=$?
tell "$s" 'the machine takes keys only, and no root (its own settings)'

user=deploy-next-$name
# The machine's public host keys came over your own way in: whatever answers at the public address must hold the same.
if [ "$port" = 22 ]; then at=$host; else at="[$host]:$port"; fi
awk -v at="$at" 'NF >= 2 { print at, $1, $2 }' "$work/hostkeys" > "$work/known"
# The command writes the value to a private file and prints where, on stderr; no value is ever shown.
echo 'opening the sealed key (this can wait a while for its turn on this machine)' >&2
told=$(npx --no-install starci app secret get --env "$name/app" vps-k3s privateKey --to-file 2>&1) || { echo "cannot open vps-k3s of $name/app: is the age key on this machine, and did grant.sh run?" >&2; exit 1; }
unsealed=$(sed -n 's/^privateKey_FILE=//p' <<< "$told" | tr -d '\r')
[ -s "$unsealed" ] || { echo "cannot read the key of vps-k3s of $name/app" >&2; exit 1; }
cp "$unsealed" "$work/key"
rm -f "$unsealed"
outside() { ssh -F none -p "$port" -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$work/known" -o ConnectTimeout=20 "$@"; }
with_key() { outside -i "$work/key" -o IdentitiesOnly=yes "$@"; }

s=0; with_key "$user@$host" "env KUBECONFIG=/etc/starci/kube/next-$name.yaml helm list --namespace next-$name >/dev/null" || s=$?
tell "$s" "$user comes in from outside with its key, and it is the same machine"
for who in root "$user"; do
    # Asked without any proof of who we are, the server answers with the ways in it offers: there must be one, a key.
    s=0
    if offered=$(outside -o PreferredAuthentications=none -o PubkeyAuthentication=no "$who@$host" true 2>&1); then s=1; fi
    [[ $offered == *'Permission denied (publickey).'* ]] || s=1
    tell "$s" "$who is offered no password from outside"
done
# Refused by the machine itself: a machine that was not reached has refused nothing.
s=0
if refused=$(with_key "root@$host" true 2>&1); then s=1; fi
[[ $refused == *'Permission denied'* ]] || s=1
tell "$s" 'root does not come in with the new key'
exit "$red"
