# lib.sh: what the scripts beside it share. Sourced by them, never run.
need() {
    local missing='' tool
    for tool in "$@"; do command -v "$tool" >/dev/null 2>&1 || missing="$missing $tool"; done
    [ -z "$missing" ] || { echo "missing on this machine:$missing. Install it, open a new window and run this again." >&2; exit 1; }
}
need_starci() {
    [ -e node_modules/.bin/starci ] || { echo 'missing: the packages of this repository. Run "npm ci" in its folder, then this again.' >&2; exit 1; }
}
# way_in <ssh name>: that login gets in with a key and without a question, and has sudo without a password.
way_in() {
    ssh -o BatchMode=yes -o ConnectTimeout=20 "$1" true \
        || { echo "\"ssh $1\" does not get in with a key and without a question. Make that work first; it may go through another machine (ProxyJump in your ssh config)." >&2; exit 1; }
    ssh -o BatchMode=yes "$1" 'sudo -n true' 2>/dev/null || { echo "the login \"$1\" has no sudo without a password on that machine" >&2; exit 1; }
}
# on_server <ssh name> <folder to send> <words for server.sh>: runs server.sh there as root and removes what was sent.
on_server() {
    local login=$1 folder=$2
    shift 2
    way_in "$login"
    tar -C "$folder" -cf - . | ssh -o BatchMode=yes "$login" "d=\$(mktemp -d) && tar -xf - -C \"\$d\" && { sudo -n sh \"\$d/server.sh\" $*; s=\$?; rm -rf \"\$d\"; exit \$s; }"
}
unit_word() { case "$1" in staging | prod) ;; *) echo 'the first word is staging or prod' >&2; exit 2 ;; esac; }
