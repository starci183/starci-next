#!/usr/bin/env bash
# pull-login.sh <ssh name of the machine that runs registry.starci.org> [<file with the password there>]
#   charts/starci-next/ci/deploy-access/pull-login.sh registry-host
# Run by the owner, once, from this repository's folder. The cluster needs a login to fetch the images. The registry has had one since it was set up that may
# only read, and only below next/: the robot next-pull. Its password lies on that machine in a file only root reads. This takes it from there, tries it at the
# registry (it must read and must not write) and seals it for staging and prod as .starcistacks/<unit>/app/secrets/registry.enc.yaml, made for the deploy to
# read. It shows no password, changes nothing on that machine, needs no age key and commits nothing. Your login there needs sudo without a password.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
. "$here/lib.sh"
[ $# -ge 1 ] && [ $# -le 2 ] || { sed -n '2,3p' "$0" >&2; exit 2; }
login=$1 file=${2:-'/srv/*.accounts/next-pull'} robot=next-pull registry=https://registry.starci.org
[[ $file =~ ^/[A-Za-z0-9/._*-]+$ ]] || { echo 'the file is an absolute path of plain letters' >&2; exit 2; }
cd "$here/../../../.."
need ssh curl npx sops
need_starci
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
way_in "$login"
ssh -o BatchMode=yes "$login" "sudo -n sh -c 'set -- $file; [ \$# -eq 1 ] && [ -s \"\$1\" ] && cat \"\$1\"'" > "$work/raw" \
    || { echo "there is no single file $file on that machine. If the registry keeps its data elsewhere, give the path as the second word: <data folder>.accounts/$robot" >&2; exit 1; }
tr -d '\r\n' < "$work/raw" > "$work/password"
printf '%s' "$robot" > "$work/user"
# curl reads the login from its input: a password in the arguments could be seen by other programs.
printf 'user = "%s:%s"\n' "$robot" "$(cat "$work/password")" > "$work/curl"
answer() { curl -s -o /dev/null -w '%{http_code}' --max-time 30 --config - "$@" < "$work/curl"; }
code=$(answer "$registry/v2/next/cli/tags/list")
[ "$code" = 200 ] || { echo "the registry does not let $robot read next/cli (it says $code): nothing was sealed" >&2; exit 1; }
code=$(answer -X POST "$registry/v2/next/cli/blobs/uploads/")
[ "$code" = 401 ] || [ "$code" = 403 ] || { echo "this login may write to the registry (it says $code); the cluster must get one that only reads: nothing was sealed" >&2; exit 1; }
for unit in staging prod; do
    # A file of an earlier run is replaced whole: adding to it would need the private key it is sealed for.
    rm -f ".starcistacks/$unit/app/secrets/registry.enc.yaml"
    npx --no-install starci app secret set --env "$unit/app" registry REGISTRY_PULL_USER REGISTRY_PULL_PASSWORD \
        --from-file REGISTRY_PULL_USER="$work/user" --from-file REGISTRY_PULL_PASSWORD="$work/password"
done
echo 'done: the login reads and cannot write. Next the two files registry.enc.yaml are committed together with images.registry.pullSecret in .starcistacks/application-stacks.yaml.'
