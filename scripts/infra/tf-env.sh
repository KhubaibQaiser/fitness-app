#!/usr/bin/env bash
# Source me in CI: `. scripts/infra/tf-env.sh`. Builds TF_ENCRYPTION (never printed) from GYMOS_STATE_PASSPHRASE.
: "${GYMOS_STATE_PASSPHRASE:?set GYMOS_STATE_PASSPHRASE (>=16 chars) in CI secrets}"
[ "${#GYMOS_STATE_PASSPHRASE}" -ge 16 ] || { echo "GYMOS_STATE_PASSPHRASE too short" >&2; return 1; }
case "$GYMOS_STATE_PASSPHRASE" in
  *[!A-Za-z0-9]*) echo "GYMOS_STATE_PASSPHRASE may contain letters and digits only" >&2; return 1 ;;
esac
export TF_ENCRYPTION="
key_provider \"pbkdf2\" \"gymos\" { passphrase = \"${GYMOS_STATE_PASSPHRASE}\" }
method \"aes_gcm\" \"gymos\" { keys = key_provider.pbkdf2.gymos }
state {
  method   = method.aes_gcm.gymos
  enforced = true
}
"
