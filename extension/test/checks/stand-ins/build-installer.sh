#!/bin/sh
set -eu
[ "$1" = '.\scripts\build-installer.ps1' ]
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
version=$(scripts/staged-vault.sh "$stage")
mkdir -p build
{
  cat scripts/installer-for-windows.sh
  tar -czf - -C "$stage" vault extension | base64
} > "build/vault-setup-$version.exe"
chmod +x "build/vault-setup-$version.exe"
