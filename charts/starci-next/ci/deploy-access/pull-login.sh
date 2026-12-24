#!/usr/bin/env bash
# pull-login.sh <ssh name of the machine that runs registry.starci.org> [<folder with the password files there>]
#   charts/starci-next/ci/deploy-access/pull-login.sh registry-host
# Run by the owner, once, from this repository's folder. The cluster needs two logins of the registry, and the registry made both itself:
#   next-pull    fetches the images; it may only read, and only below next/
#   next-backup  brings the sealed backups to next/db-backup; it can neither remove nor replace one
# Their passwords lie on that machine in files only root reads. This takes them from there, tries each at the registry (what it must be able to do, and what it
# must not) and seals them for staging and prod as .starcistacks/<unit>/app/secrets/registry.enc.yaml and registry-backup.enc.yaml, made for the deploy to
# read. It shows no password, changes nothing on that machine, needs no age key and commits nothing. Your login there needs sudo without a password.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
. "$here/lib.sh"
[ $# -ge 1 ] && [ $# -le 2 ] || { sed -n '2,3p' "$0" >&2; exit 2; }
login=$1 folder=${2:-} registry=https://registry.starci.org
[ -z "$folder" ] || [[ $folder =~ ^/[A-Za-z0-9/._-]+$ ]] || { echo 'the folder is an absolute path of plain letters' >&2; exit 2; }
cd "$here/../../../.."
need ssh curl npx sops
need_starci
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
way_in "$login"
# The folder is <data of the registry>.accounts; the registry's data lies in /srv or one folder deeper.
for robot in next-pull next-backup; do
    files="/srv/*.accounts/$robot /srv/*/*.accounts/$robot"
    [ -z "$folder" ] || files="$folder/$robot"
    said=0
    ssh -o BatchMode=yes "$login" "sudo -n sh -s -- $robot" > "$work/raw" <<END || said=$?
found=
for file in $files; do
    if [ -s "\$file" ]; then
        if [ -n "\$found" ]; then echo "there are two: \$found and \$file. Give the folder of the running registry as the second word" >&2; exit 4; fi
        found=\$file
    fi
done
if [ -z "\$found" ]; then exit 3; fi
cat "\$found"
END
    if [ "$said" -eq 3 ]; then
        echo "there is no file $robot in ${folder:-a folder /srv/*.accounts or /srv/*/*.accounts} on that machine: nothing was sealed." >&2
        if [ "$robot" = next-backup ]; then echo 'The registry makes it once its host file says backups: [{namespace: next, keepDays: 14}] and that was applied.' >&2; fi
        exit 1
    fi
    [ "$said" -eq 0 ] || { echo "the password of $robot could not be read on that machine: nothing was sealed" >&2; exit 1; }
    tr -d '\r\n' < "$work/raw" > "$work/$robot"
    # curl reads the login from its input: a password in the arguments could be seen by other programs.
    printf 'user = "%s:%s"\n' "$robot" "$(cat "$work/$robot")" > "$work/$robot.curl"
done
answer() { curl -s -o /dev/null -w '%{http_code}' --max-time 30 --config - "${@:2}" < "$work/$1.curl"; }
# <robot> <what it says when it fails> <the codes that are right> <curl arguments>
must() {
    local code
    code=$(answer "$1" "${@:4}")
    [[ " $3 " == *" $code "* ]] || { echo "$1 $2 (the registry says $code): nothing was sealed" >&2; exit 1; }
}
must next-pull 'cannot read the images' 200 "$registry/v2/next/cli/tags/list"
must next-pull 'may write to the registry; the cluster must get one that only reads' '401 403' -X POST "$registry/v2/next/cli/blobs/uploads/"
# Before the first backup the repository does not exist yet: 404 is as good as 200.
must next-backup 'does not reach the backups' '200 404' "$registry/v2/next/db-backup/tags/list"
must next-backup 'may write images; the cluster must get one that only brings backups' '401 403' -X POST "$registry/v2/next/cli/blobs/uploads/"
must next-backup 'may remove a backup' '401 403' -X DELETE "$registry/v2/next/db-backup/manifests/00000000T000000Z"
printf '%s' next-pull > "$work/user"
for unit in staging prod; do
    # A file of an earlier run is replaced whole: adding to it would need the private key it is sealed for.
    rm -f ".starcistacks/$unit/app/secrets/registry.enc.yaml" ".starcistacks/$unit/app/secrets/registry-backup.enc.yaml"
    npx --no-install starci app secret set --env "$unit/app" registry REGISTRY_PULL_USER REGISTRY_PULL_PASSWORD \
        --from-file REGISTRY_PULL_USER="$work/user" --from-file REGISTRY_PULL_PASSWORD="$work/next-pull"
    npx --no-install starci app secret set --env "$unit/app" registry-backup REGISTRY_BACKUP_PASSWORD --from-file REGISTRY_BACKUP_PASSWORD="$work/next-backup"
done
echo 'done: both logins can do what they are for and no more. Next the four sealed files (registry and registry-backup of staging and prod) are committed together with'
echo 'images.registry.pullSecret and the registry-backup Secret in .starcistacks/application-stacks.yaml.'
