#!/usr/bin/env bash
# Source me in CI: `. scripts/infra/tf-env.sh`. Builds TF_ENCRYPTION (never printed): state is written with
# GYMOS_STATE_PASSPHRASE, and state saved with TF_STATE_PASSPHRASE can still be read.
: "${GYMOS_STATE_PASSPHRASE:?set GYMOS_STATE_PASSPHRASE (>=16 chars) in CI secrets}"
[ "${#GYMOS_STATE_PASSPHRASE}" -ge 16 ] || { echo "GYMOS_STATE_PASSPHRASE too short" >&2; return 1; }
case "$GYMOS_STATE_PASSPHRASE" in
  *[!A-Za-z0-9]*) echo "GYMOS_STATE_PASSPHRASE may contain letters and digits only" >&2; return 1 ;;
esac
: "${TF_STATE_PASSPHRASE:?set TF_STATE_PASSPHRASE (>=16 chars) in CI secrets}"
[ "${#TF_STATE_PASSPHRASE}" -ge 16 ] || { echo "TF_STATE_PASSPHRASE too short" >&2; return 1; }
export TF_ENCRYPTION="
key_provider \"pbkdf2\" \"gymos\" { passphrase = \"${GYMOS_STATE_PASSPHRASE}\" }
method \"aes_gcm\" \"gymos\" { keys = key_provider.pbkdf2.gymos }
key_provider \"pbkdf2\" \"main\" { passphrase = \"${TF_STATE_PASSPHRASE}\" }
method \"aes_gcm\" \"main\" { keys = key_provider.pbkdf2.main }
state {
  method   = method.aes_gcm.gymos
  enforced = true
  fallback { method = method.aes_gcm.main }
}
"
