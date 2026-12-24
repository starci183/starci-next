#!/usr/bin/env bash
# check.sh <staging|prod> <ssh name of the k3s machine> <public host> <public port>
#   charts/starci-next/ci/deploy-access/check.sh staging next-app deploy.example.org 2222
# After grant.sh, once the public port leads to the machine: asks the machine, over your own way in, whether it takes passwords or root and whether the
# four database Secrets stand (names only); then comes in from outside, over the public address. Every line must say PASS, or the exit code is 1: close the port again.
# It opens no sealed file, so it needs no age key: it makes a key of its own, let in for the new login for ten minutes and taken out at the end. The two real
# keys were proved by grant.sh; what is new here is the way through the public port, and that is the same for every key.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
. "$here/lib.sh"
[ $# -eq 4 ] || { sed -n '2,3p' "$0" >&2; exit 2; }
name=$1 login=$2 host=$3 port=$4
unit_word "$name"
cd "$here/../../../.."
need ssh ssh-keygen tar awk
work=$(mktemp -d)
let_in=''
leave() {
    local s=$?
    if [ -n "$let_in" ] && ! (on_server "$login" "$work/send" check-done "$name"); then
        echo 'FAIL  the one-time key could not be taken out; the machine refuses it after ten minutes, run this again to take it out'
        s=1
    fi
    rm -rf "$work"
    exit "$s"
}
trap leave EXIT
red=0
tell() { if [ "$1" = 0 ]; then echo "PASS  $2"; else echo "FAIL  $2"; red=1; fi; }

mkdir "$work/send"
cp "$here/server.sh" "$work/send/"
ssh-keygen -q -t ed25519 -N '' -C check-once -f "$work/key"
cp "$work/key.pub" "$work/send/once.pub"
let_in=1
s=0; on_server "$login" "$work/send" check "$name" > "$work/said" || s=$?
tell "$s" 'the machine takes keys only, and no root (its own settings)'
s=0; grep -qx db-secrets-complete "$work/said" || s=1
tell "$s" "the four database Secrets of next-$name stand with all their keys"

user=deploy-next-$name
# The machine's public host keys came over your own way in: whatever answers at the public address must hold the same.
if [ "$port" = 22 ]; then at=$host; else at="[$host]:$port"; fi
awk -v at="$at" 'NF >= 2 { print at, $1, $2 }' "$work/said" > "$work/known"
outside() { ssh -F none -p "$port" -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$work/known" -o ConnectTimeout=20 "$@"; }
with_key() { outside -i "$work/key" -o IdentitiesOnly=yes "$@"; }

s=0; with_key "$user@$host" "env KUBECONFIG=/etc/starci/kube/next-$name.yaml helm list --namespace next-$name >/dev/null" || s=$?
tell "$s" "$user comes in from outside with a key, and it is the same machine"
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
tell "$s" 'root does not come in with that key'
exit "$red"
