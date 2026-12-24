#!/bin/sh
# macOS 설치 파일(.pkg)을 만든다. 처음 설치할 때 쓴다 (자동 업데이트는 묶음을 받는다).
#
#   scripts/macos/build-pkg.sh <arm64 폴더> <amd64 폴더> <출력 폴더>   → <출력 폴더>/vault-setup-<버전>.pkg
#
# 두 폴더는 자동 업데이트 묶음의 내용(vault 와 버전을 매긴 extension/)이다. scripts/bundle-macos.sh 가 방금 만든 것을
# 넘기고, 이미 올라간 릴리스의 묶음을 풀어 넘겨도 된다 (그 릴리스와 같은 바이너리 — 빌드에 든 업데이트 토큰까지 — 로 만든다).
# 두 아키텍처의 vault 를 하나로 합치고(lipo), 확장은 arm64 쪽의 것을 넣는다 (두 묶음의 확장은 같은 소스·같은 버전).
#
# 내용은 페이로드가 아니라 설치 단계(scripts/macos/postinstall) 옆에 두고 그 스크립트가 install.sh 와 같은 순서로 놓는다.
# 페이로드로 두면 Installer 는 예전 버전에만 있던 확장 파일을 지우지 않고, manifest.json 을 마지막에 쓰는 순서도 정할 수 없다.
set -eu
cd "$(dirname "$0")/../.."
arm=${1:?사용법: scripts/macos/build-pkg.sh <arm64 폴더> <amd64 폴더> <출력 폴더>}
amd=${2:?사용법: scripts/macos/build-pkg.sh <arm64 폴더> <amd64 폴더> <출력 폴더>}
out=${3:?사용법: scripts/macos/build-pkg.sh <arm64 폴더> <amd64 폴더> <출력 폴더>}
[ "$(lipo -archs "$arm/vault")" = arm64 ] || { echo "$arm/vault 가 arm64 가 아닙니다" >&2; exit 1; }
[ "$(lipo -archs "$amd/vault")" = x86_64 ] || { echo "$amd/vault 가 x86_64 가 아닙니다" >&2; exit 1; }
cmp -s "$arm/extension/manifest.json" "$amd/extension/manifest.json" || { echo "두 폴더의 확장 버전이 다릅니다" >&2; exit 1; }
version=$(sed -n -E 's/^ *"version": "([^"]+)".*/\1/p' "$arm/extension/manifest.json")
[ -n "$version" ] || { echo "확장 manifest.json 에서 버전을 읽지 못했습니다" >&2; exit 1; }
mkdir -p "$out"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mkdir "$work/scripts"
lipo -create -output "$work/scripts/vault" "$arm/vault" "$amd/vault"
cp -R "$arm/extension" "$work/scripts/extension"
cp scripts/macos/postinstall scripts/macos/com.pleand.vault.json "$work/scripts/"
COPYFILE_DISABLE=1 pkgbuild --nopayload --scripts "$work/scripts" --identifier com.pleand.vault --version "$version" "$work/vault.pkg" >/dev/null
sed "s/@VERSION@/$version/" scripts/macos/distribution.xml > "$work/distribution.xml"
pkg="$out/vault-setup-$version.pkg"
productbuild --distribution "$work/distribution.xml" --resources scripts/macos/resources --package-path "$work" "$pkg" >/dev/null
echo "$pkg ($(wc -c < "$pkg" | tr -d ' ')바이트)"
