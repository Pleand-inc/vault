#!/bin/sh
set -eu
stage=$1
start=$(sed -n -E 's/^ *"version": "([0-9]+\.[0-9]+)\.[0-9]+".*$/\1/p' extension/manifest.json)
version="$start.$(git rev-list --count HEAD)"
mkdir -p "$stage/extension"
sed -e "s|@VERSION@|$version|" -e "s|@SOURCE@|${VAULT_UPDATE_SOURCE:-}|" scripts/vault.sh > "$stage/vault"
chmod +x "$stage/vault"
if [ -n "${VAULT_SERVER_ADDRESS:-}" ]; then
  echo "{ \"address\": \"$VAULT_SERVER_ADDRESS\" }" > "$stage/extension/server.json"
else
  echo null > "$stage/extension/server.json"
fi
echo "$version"
