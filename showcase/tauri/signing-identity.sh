#!/bin/bash
# Prints the identity build.sh signs the macOS app and its helpers with ("-" is ad hoc):
#   1. APPLE_SIGNING_IDENTITY when it is set (the release workflow's Developer ID);
#   2. else the local identity named in ./signing-identity, the build's setting: one line, the certificate's name, made
#      in Keychain Access (never committed). It is signed with by its hash. Named but not in the keychain, or two
#      certificates with that name: nothing is built;
#   3. else as before: the first Developer ID Application certificate in the keychain, else ad hoc.
# A stable identity keeps macOS's permissions across rebuilds.
set -euo pipefail
if [ -n "${APPLE_SIGNING_IDENTITY:-}" ]; then printf '%s\n' "$APPLE_SIGNING_IDENTITY"; exit 0; fi
setting="$(cd "$(dirname "$0")" && pwd)/signing-identity"
name=""
[ -f "$setting" ] && name="$(sed -n '/^[[:space:]]*#/d; /[^[:space:]]/{s/^[[:space:]]*//; s/[[:space:]]*$//; p; q;}' "$setting")"
if [ -n "$name" ]; then
  hashes="$(security find-identity -p codesigning 2>/dev/null | awk -v want="\"$name\"" '$1 ~ /^[0-9]+\)$/ { n = $0; sub(/^[^"]*/, "", n); sub(/ \(.*$/, "", n); if (n == want) print $2 }' | sort -u)"
  count="$(printf '%s' "$hashes" | grep -c . || true)"
  if [ "$count" = 0 ]; then
    echo "The signing identity \"$name\", named in $setting, isn't in the keychain, so nothing was built. Make it in Keychain Access, or empty that file to build as before." >&2
    exit 1
  fi
  if [ "$count" != 1 ]; then
    echo "Two or more certificates in the keychain are named \"$name\", so nothing was built. Delete all but one in Keychain Access." >&2
    exit 1
  fi
  echo "Signing with the local identity \"$name\" ($hashes)." >&2
  printf '%s\n' "$hashes"
  exit 0
fi
id="$(security find-identity -v -p codesigning 2>/dev/null | sed -n 's/.*"\(Developer ID Application: [^"]*\)".*/\1/p' | head -1)"
printf '%s\n' "${id:--}"
