#!/bin/sh
# server.sh <grant|check|check-done|revoke> <staging|prod> [--dry-run] [--harden-ssh]: run as root ON the k3s machine by grant.sh, check.sh and revoke.sh.
# grant (with ci.pub, operator.pub and deployer.yaml beside it) makes the Linux user, the namespace, the rights inside it and the user's own kubeconfig;
# running it again renews the two keys. It also makes the four database Secrets with random passwords, but only when none of them exists: nobody sees them, they
# are nowhere else, and they are never written over. revoke takes the user, its keys and its rights away; the namespace, those Secrets and all that runs there stay.
# check (with once.pub beside it) says whether the SSH server takes passwords or root, and lets that one key in for ten minutes; check-done takes it out again.
# --dry-run looks and prints what would be done. It prints no secret: the output is the machine's PUBLIC host keys, messages go to stderr.
set -eu
umask 077
here=$(cd "$(dirname "$0")" && pwd)
action=${1:-} unit=${2:-} dry='' harden=''
case "$action:$unit" in grant:staging | grant:prod | check:staging | check:prod | check-done:staging | check-done:prod | revoke:staging | revoke:prod) shift 2 ;; *) echo 'usage: server.sh <grant|check|check-done|revoke> <staging|prod> [--dry-run] [--harden-ssh]' >&2; exit 2 ;; esac
for flag in "$@"; do case "$flag" in --dry-run) dry=1 ;; --harden-ssh) harden=1 ;; *) echo "unknown: $flag" >&2; exit 2 ;; esac; done
ns=next-$unit
user=deploy-$ns
admin=/etc/rancher/k3s/k3s.yaml
config=/etc/starci/kube/$ns.yaml
hardened=/etc/ssh/sshd_config.d/00-starci-deploy.conf
say() { echo "server: $*" >&2; }
would() { say "would: $*"; }
stop() { say "STOP: $*"; exit 1; }
[ "$(id -u)" = 0 ] || stop 'run it as root'
[ -r "$admin" ] || stop "$admin is not there: is this the k3s machine?"
k() { KUBECONFIG=$admin kubectl "$@"; }
exists() { id "$user" >/dev/null 2>&1; }
db_secrets='db-admin db-app db-migrate db-bootstrap'
db_keys() {
    case "$1" in
        db-admin) echo POSTGRES_PASSWORD ;;
        db-app | db-migrate) echo IDENTITY_DB_URL COMMERCE_DB_URL CORE_DB_URL CAREER_DB_URL ;;
        db-bootstrap) echo DATABASE_URL IDENTITY_DB_APP_PASSWORD IDENTITY_DB_READONLY_PASSWORD COMMERCE_DB_APP_PASSWORD COMMERCE_DB_READONLY_PASSWORD \
            CORE_DB_APP_PASSWORD CORE_DB_READONLY_PASSWORD CAREER_DB_APP_PASSWORD CAREER_DB_READONLY_PASSWORD ;;
    esac
}
# Which of the four exist, and which keys they lack. It asks for names only: no value leaves the cluster.
look_at_db_secrets() {
    there='' absent='' lacking=''
    for secret in $db_secrets; do
        if [ -z "$(k get secret "$secret" --namespace "$ns" --ignore-not-found -o name)" ]; then
            absent="$absent $secret"
            continue
        fi
        there="$there $secret"
        held=" $(k get secret "$secret" --namespace "$ns" -o 'go-template={{range $key, $value := .data}}{{if $value}}{{$key}} {{end}}{{end}}')"
        for key in $(db_keys "$secret"); do
            case "$held" in *" $key "*) ;; *) lacking="$lacking $secret/$key" ;; esac
        done
    done
}
# Takes every one-time key of check.sh out of the user's keys; the two real ones stay.
forget_once() {
    keys=$(getent passwd "$user" | cut -d: -f6)/.ssh/authorized_keys
    awk '$NF != "check-once"' "$keys" > "$keys.new"
    chown "$user:$user" "$keys.new"
    mv "$keys.new" "$keys"
}

if [ "$action" = check-done ]; then
    if exists; then
        forget_once
        say "the one-time key of the check is gone; $user has $(wc -l < "$keys") keys"
    else
        say "there is no user $user, so no key to take out"
    fi
    exit 0
fi

if [ "$action" = revoke ]; then
    if [ -n "$dry" ]; then
        if exists; then would "end the sessions of $user and delete the user with its home folder and keys"; else say "there is no user $user"; fi
        would "delete $config"
        would "delete the RoleBinding, the Role, the token and the ServiceAccount deployer in $ns"
        would "leave the namespace $ns, its database Secrets and everything that runs in it alone"
        exit 0
    fi
    # The rights first: from here on a copied token is worth nothing.
    k delete rolebinding,role,serviceaccount deployer --namespace "$ns" --ignore-not-found >&2
    k delete secret deployer-token --namespace "$ns" --ignore-not-found >&2
    rm -f "$config"
    if exists; then
        if pgrep -u "$user" >/dev/null; then
            pkill -KILL -u "$user"
            sleep 1
        fi
        userdel --remove "$user" >&2
    fi
    say "revoked: $user, its keys and its rights in $ns are gone; what runs there and the database Secrets ($db_secrets) were not touched"
    exit 0
fi


# The port will be open to the internet: keys only, and never root. `sshd -T` prints the settings in force, Match blocks included.
open_doors() {
    for who in root "$user"; do
        sshd -T -C "user=$who,host=outside.invalid,addr=203.0.113.1" 2>/dev/null | awk '
            $1 == "passwordauthentication" && $2 != "no" { print "PasswordAuthentication no" }
            $1 == "kbdinteractiveauthentication" && $2 != "no" { print "KbdInteractiveAuthentication no" }
            $1 == "permitrootlogin" && $2 != "no" { print "PermitRootLogin no" }'
    done | sort -u
}
sshd -T >/dev/null 2>&1 || stop 'sshd does not tell its settings (sshd -T)'
loose=$(open_doors)
if [ "$action" = check ]; then
    [ -z "$loose" ] || { say 'the SSH server of this machine must be set to:'; printf '%s\n' "$loose" | sed 's/^/    /' >&2; }
    exists || stop "there is no user $user: run grant.sh first"
    forget_once
    # It may do no more than the two real keys, and is worth nothing after ten minutes even if nobody takes it out.
    printf 'restrict,expiry-time="%s" %s check-once\n' "$(date -d '+10 minutes' +%Y%m%d%H%M)" "$(cut -d' ' -f1,2 "$here/once.pub")" >> "$keys"
    cat /etc/ssh/ssh_host_*_key.pub
    look_at_db_secrets
    [ -z "$absent" ] || say "$ns lacks the Secrets:$absent"
    [ -z "$lacking" ] || say "$ns lacks the keys:$lacking"
    if [ -z "$absent$lacking" ]; then echo db-secrets-complete; fi
    [ -z "$loose" ] || exit 1
    exit 0
fi
command -v pgrep >/dev/null || stop 'pgrep is not installed (package procps)'
command -v helm >/dev/null || stop 'helm is not installed'
command -v openssl >/dev/null || stop 'openssl is not installed'
# Looked at before anything is changed. The four hold the same passwords in several places, so half of them is worse than none.
look_at_db_secrets
[ -z "$there" ] || [ -z "$absent" ] || stop "of the database Secrets in $ns these exist:$there; these do not:$absent. They belong together and none is made on its own: nothing was changed"
[ -z "$lacking" ] || stop "the database Secrets in $ns lack the keys:$lacking. Nothing was changed"
if [ -n "$absent" ] && [ -n "$(k get persistentvolumeclaim "data-$ns-db-0" --namespace "$ns" --ignore-not-found -o name)" ]; then
    stop "a database already lies in $ns (data-$ns-db-0), but its Secrets do not exist: new passwords would not open it. Nothing was changed"
fi
if [ -n "$loose" ] && [ -z "$harden" ]; then
    say 'the SSH server of this machine accepts passwords or root. Set these lines in /etc/ssh/sshd_config and reload it, or run again with --harden-ssh:'
    printf '%s\n' "$loose" | sed 's/^/    /' >&2
    [ -n "$dry" ] || stop 'nothing was changed'
fi
if [ -n "$loose" ] && [ -n "$harden" ]; then
    # Whoever logs in as root would lock themselves out.
    [ "${SUDO_USER:-root}" != root ] || stop 'you are logged in as root: first make a login of your own with a key and sudo, then run this again with that login'
    [ -s "$(getent passwd "$SUDO_USER" | cut -d: -f6)/.ssh/authorized_keys" ] || stop "$SUDO_USER has no SSH key here: closing passwords would lock that login out"
    if [ -n "$dry" ]; then
        would "write $hardened with these lines and reload the SSH server:"
        printf '%s\n' "$loose" | sed 's/^/    /' >&2
    else
        mkdir -p "$(dirname "$hardened")"
        # All three each time, so that a later run never drops what an earlier one closed.
        printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\n' > "$hardened"
        sshd -t || { rm -f "$hardened"; stop 'the SSH server refuses the new lines: they were taken back'; }
        [ -z "$(open_doors)" ] || { rm -f "$hardened"; stop "the lines in $hardened do not win over the machine's own: change /etc/ssh/sshd_config by hand"; }
        systemctl reload ssh 2>/dev/null || systemctl reload sshd 2>/dev/null || kill -HUP "$(cat /run/sshd.pid)" || stop 'the SSH server did not reload'
        say 'the SSH server now takes keys only, and no root'
    fi
fi
if [ -n "$dry" ]; then
    if exists; then say "the user $user exists: only its two keys would be replaced"; else would "make the user $user: no password, no sudo, no groups"; fi
    would "let two keys in for it that open no terminal and forward nothing"
    would "make the namespace $ns if it is missing, with the rule that no pod may mount the machine's disk or run privileged"
    would "give the ServiceAccount deployer the rights of deployer.yaml, which end at $ns"
    would "write $config, readable by $user alone"
    if [ -n "$absent" ]; then would "make the Secrets$absent in $ns with random passwords"; else say "the Secrets$there exist with all their keys: they would be left alone"; fi
    exit 0
fi

if ! exists; then useradd --create-home --shell /bin/bash "$user"; fi
passwd --lock "$user" >/dev/null
[ "$(id -nG "$user")" = "$user" ] || stop "$user is in other groups ($(id -nG "$user")): this login must have none"
home=$(getent passwd "$user" | cut -d: -f6)
install -d -m 0700 -o "$user" -g "$user" "$home/.ssh"
# `restrict`: no terminal, no port, agent or X11 forwarding. The harness sends its steps as shell commands, so a shell must stay. These two keys and nothing else.
{ printf 'restrict %s\n' "$(cat "$here/ci.pub")"; printf 'restrict %s\n' "$(cat "$here/operator.pub")"; } > "$home/.ssh/authorized_keys"
chown "$user:$user" "$home/.ssh/authorized_keys"
say "user $user: no password, no sudo, two keys"

# The very object the deploy applies later, so that its apply finds nothing to change.
printf '{"apiVersion":"v1","kind":"Namespace","metadata":{"name":"%s","labels":{"app.kubernetes.io/managed-by":"starci"}}}' "$ns" | k apply -f - >&2
# Who may make pods could otherwise mount the machine's disk and read every other unit.
k label namespace "$ns" pod-security.kubernetes.io/enforce=baseline --overwrite >&2
sed "s/NAMESPACE/$ns/g" "$here/deployer.yaml" | k apply -f - >&2

if [ -n "$absent" ]; then
    # Hexadecimal, so a password stands in a URL as it is. They travel on stdin only. All four carry one mark, so that a run that breaks off takes back its own.
    random() { openssl rand -hex 24; }
    mark=$(openssl rand -hex 8)
    root_pw=$(random) app_urls='' migrate_urls='' role_pws=''
    for db in identity commerce core career; do
        upper=$(echo "$db" | tr a-z A-Z)
        app_login=${db}_app
        # The one login that is not named after its database: the grants of the old one stand on this name.
        [ "$db" != core ] || app_login=app_be
        app_pw=$(random)
        migrate_pw=$(random)
        read_pw=$(random)
        app_urls="$app_urls    ${upper}_DB_URL: postgresql://$app_login:$app_pw@db:5432/starci_next
"
        migrate_urls="$migrate_urls    ${upper}_DB_URL: postgresql://${db}_migrator:$migrate_pw@db:5432/starci_next
"
        role_pws="$role_pws    ${upper}_DB_APP_PASSWORD: \"$app_pw\"
    ${upper}_DB_READONLY_PASSWORD: \"$read_pw\"
"
    done
    secret() { printf -- '---\napiVersion: v1\nkind: Secret\nmetadata:\n  name: %s\n  namespace: %s\n  labels: {starci.org/made-by-run: "%s"}\ntype: Opaque\nstringData:\n%s\n' "$1" "$ns" "$mark" "$2"; }
    {
        secret db-admin "    POSTGRES_PASSWORD: \"$root_pw\""
        secret db-app "$app_urls"
        secret db-migrate "$migrate_urls"
        secret db-bootstrap "    DATABASE_URL: postgresql://postgres:$root_pw@db:5432/starci_next
$role_pws"
    } | k create -f - >&2 || { k delete secret --namespace "$ns" -l "starci.org/made-by-run=$mark" >&2; stop 'the database Secrets could not be made; what this run had made of them was taken back'; }
    look_at_db_secrets
    [ -z "$absent$lacking" ] || stop "the database Secrets are not complete:$absent$lacking"
    say "made the Secrets$there in $ns; their passwords are nowhere else"
else
    say "the Secrets$there exist with all their keys: left alone"
fi

token=''
for _ in 1 2 3 4 5 6 7 8 9 10; do
    token=$(k get secret deployer-token --namespace "$ns" -o 'jsonpath={.data.token}' | base64 -d)
    [ -z "$token" ] || break
    sleep 1
done
[ -n "$token" ] || stop 'the cluster made no token for the deployer'
api=$(k config view --raw --minify -o 'jsonpath={.clusters[0].cluster.server}')
ca=$(k config view --raw --minify -o 'jsonpath={.clusters[0].cluster.certificate-authority-data}')
install -d -m 0755 /etc/starci /etc/starci/kube
cat > "$config.new" <<YAML
apiVersion: v1
kind: Config
clusters: [{name: k3s, cluster: {server: "$api", certificate-authority-data: "$ca"}}]
users: [{name: deployer, user: {token: "$token"}}]
contexts: [{name: $ns, context: {cluster: k3s, user: deployer, namespace: $ns}}]
current-context: $ns
YAML
chown "root:$user" "$config.new"; chmod 0640 "$config.new"; mv "$config.new" "$config"
token=''
say "kubeconfig $config: readable by $user"

# The proof, as that user.
as() { runuser -u "$user" -- "$@"; }
kc() { as env KUBECONFIG="$config" kubectl "$@"; }
as test -r "$config" || stop "$user cannot read its kubeconfig"
! as test -r "$admin" || stop "$user can read $admin, which is the whole cluster"
! as sudo -n true 2>/dev/null || stop "$user has sudo"
kc get --raw /readyz >/dev/null || stop 'the cluster does not answer'
as env KUBECONFIG="$config" helm list --namespace "$ns" >/dev/null || stop 'helm cannot read its releases'
[ "$(kc auth can-i create deployments --namespace "$ns" 2>/dev/null)" = yes ] || stop 'it may not deploy'
for other in default kube-system next-staging next-prod; do
    [ "$other" != "$ns" ] || continue
    [ "$(kc auth can-i get secrets --namespace "$other" 2>/dev/null)" = no ] || stop "it can read the Secrets of $other"
done
[ "$(kc auth can-i list nodes 2>/dev/null)" = no ] || stop 'it can read the whole cluster'
say "proved: $user deploys in $ns and nowhere else"
cat /etc/ssh/ssh_host_*_key.pub
