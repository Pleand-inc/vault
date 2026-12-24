#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=${1:?사용법: scripts/bundle-macos.sh <출력 폴더>}
mkdir -p "$out"
out=$(cd "$out" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
notices="$work/THIRD-PARTY-NOTICES.txt"

NODE_RUN=""
if command -v fnm >/dev/null 2>&1; then NODE_RUN="fnm exec --using=$(cat extension/.node-version)"; fi

version="" version_name=""
for arch in arm64 amd64; do
  env VAULT_STAGE_ONLY="$work/$arch" VAULT_GOARCH="$arch" VAULT_VERSION_NAME="$version_name" ./scripts/install.sh >/dev/null
  line=$(grep -E '^ *"version": "[^"]+", "version_name": "[^"]*",$' "$work/$arch/extension/manifest.json")
  v=$(echo "$line" | sed -E 's/^ *"version": "([^"]+)".*/\1/')
  name=$(echo "$line" | sed -E 's/.*"version_name": "([^"]*)",$/\1/')
  if [ -z "$version" ]; then
    version=$v version_name=$name
    $NODE_RUN node extension/scripts/notices-of-the-libraries.ts "$notices" aarch64-apple-darwin x86_64-apple-darwin
  fi
  [ "$v" = "$version" ] && [ "$name" = "$version_name" ] || { echo "두 묶음의 버전이 다릅니다: $version / $v" >&2; exit 1; }
  cp "$notices" "$work/$arch/extension/"

  want=$arch; [ "$arch" = amd64 ] && want=x86_64
  got=$(lipo -archs "$work/$arch/vault")
  [ "$got" = "$want" ] || { echo "vault 바이너리가 $want 이 아닙니다: $got" >&2; exit 1; }
done
native=$(uname -m); [ "$native" = x86_64 ] && native=amd64
got=$("$work/$native/vault" version)
[ "$got" = "$version" ] || { echo "vault version 이 $got 입니다 ($version 이어야 함)" >&2; exit 1; }

for arch in arm64 amd64; do
  tarball="$out/vault-$version-darwin-$arch.tar.gz"
  # COPYFILE_DISABLE: macOS tar 가 확장 속성을 ._* 파일로 넣지 않게 한다 (묶음에는 vault 와 extension/ 만 있어야 한다).
  COPYFILE_DISABLE=1 tar -czf "$tarball" -C "$work/$arch" vault extension
  echo "$tarball ($(wc -c < "$tarball" | tr -d ' ')바이트)"
done
./scripts/macos/build-pkg.sh "$work/arm64" "$work/amd64" "$out"
echo "버전: $version ($version_name)"
