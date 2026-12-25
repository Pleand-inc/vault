#!/bin/sh
set -eu
stage=$(mktemp -d)
work=$(mktemp -d)
trap 'rm -rf "$stage" "$work"' EXIT
version=$(scripts/staged-vault.sh "$stage")
mkdir -p "$1"
for processor in arm64 amd64; do
  tar -czf "$1/vault-$version-darwin-$processor.tar.gz" -C "$stage" vault extension
done
pkgbuild --nopayload --scripts "$stage" --identifier com.example.vault --version "$version" "$work/vault.pkg"
productbuild --package "$work/vault.pkg" "$1/vault-setup-$version.pkg"
