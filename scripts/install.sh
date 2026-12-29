#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

APP_DIR="/Library/Application Support/vault"
BIN_DIR=${VAULT_BIN_DIR:-"$APP_DIR/bin"}
EXT_DIR=${VAULT_EXT_DIR:-"$APP_DIR/extension"}
SUDO=${VAULT_SUDO-sudo}
if [ -n "$SUDO" ]; then OWNER="-o root -g wheel"; else OWNER=""; fi
if [ -n "$SUDO" ] && [ -z "${VAULT_BIN_DIR:-}" ]; then
  COMMAND=/usr/local/bin/vault
  has_a_last_step=yes
else
  COMMAND="$BIN_DIR/vault"
  has_a_last_step=no
fi

case "${VAULT_GOARCH:-}" in
  "") target="" ;;
  arm64) target=aarch64-apple-darwin ;;
  amd64) target=x86_64-apple-darwin ;;
  *)
    echo "VAULT_GOARCH 는 arm64 또는 amd64 여야 합니다: $VAULT_GOARCH" >&2
    exit 1
    ;;
esac
built=${CARGO_TARGET_DIR:-target}

git submodule update --init code-checks

commit=$(git rev-parse --short HEAD 2>/dev/null || echo unknown)
git diff --quiet HEAD 2>/dev/null || commit="$commit-dirty"
base=$(sed -n -E 's/^ *"version": "([0-9]+\.[0-9]+)\.[0-9]+",$/\1/p' extension/manifest.json)
VERSION="$base.$(git rev-list --count HEAD 2>/dev/null || echo 0)"
VERSION_NAME=${VAULT_VERSION_NAME:-"$VERSION ($commit $(date -u +%Y-%m-%dT%H:%MZ))"}

stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

echo "버전: $VERSION_NAME"
VAULT_BUILD_VERSION=$VERSION cargo build --locked --release --package vault ${target:+--target "$target"}
cp "$built/${target:+$target/}release/vault" "$stage/vault"
codesign --force --sign - --options runtime "$stage/vault"

NODE_RUN=""
if command -v fnm >/dev/null 2>&1; then
  node_version=$(cat extension/.node-version)
  fnm install "$node_version" >/dev/null 2>&1 || true
  NODE_RUN="fnm exec --using=$node_version"
fi
if [ ! -x extension/node_modules/.bin/tsc ] || [ extension/package-lock.json -nt extension/node_modules/.package-lock.json ]; then
  (cd extension && $NODE_RUN npm ci --silent)
fi
(cd extension && $NODE_RUN node scripts/build.ts >/dev/null)
cp -R extension/dist "$stage/extension"
rm "$stage/extension/manifest.json"
sed -E "s/^( *)\"version\": \"[^\"]*\",\$/\1\"version\": \"$VERSION\", \"version_name\": \"$VERSION_NAME\",/" \
  extension/manifest.json > "$stage/manifest.json"
grep -q "\"version_name\": \"$VERSION_NAME\"" "$stage/manifest.json" || { echo "manifest.json 에 버전을 매기지 못했습니다" >&2; exit 1; }

if [ -n "${VAULT_STAGE_ONLY:-}" ]; then
  mkdir -p "$VAULT_STAGE_ONLY"
  rm -rf "$VAULT_STAGE_ONLY/vault" "$VAULT_STAGE_ONLY/extension"
  cp "$stage/vault" "$VAULT_STAGE_ONLY/vault"
  cp -R "$stage/extension" "$VAULT_STAGE_ONLY/extension"
  cp "$stage/manifest.json" "$VAULT_STAGE_ONLY/extension/manifest.json"
  echo "준비했습니다: $VAULT_STAGE_ONLY ($VERSION_NAME)"
  exit 0
fi

if [ -z "${VAULT_BIN_DIR:-}" ]; then
  # shellcheck disable=SC2086
  $SUDO install -d -m 0755 $OWNER "$APP_DIR"
  if [ -L "$BIN_DIR" ] || [ -f "$BIN_DIR" ]; then $SUDO rm -f "$BIN_DIR"; fi
fi
# shellcheck disable=SC2086
$SUDO install -d -m 0755 $OWNER "$BIN_DIR"
# shellcheck disable=SC2086
$SUDO install -m 0755 $OWNER "$stage/vault" "$BIN_DIR/vault"
$SUDO mkdir -p "$EXT_DIR"
$SUDO rsync -a --delete --exclude manifest.json "$stage/extension/" "$EXT_DIR/"
# shellcheck disable=SC2086
$SUDO install -m 0644 $OWNER "$stage/manifest.json" "$EXT_DIR/manifest.json"
if [ -n "$SUDO" ]; then
  $SUDO chown -R root:wheel "$EXT_DIR"
  $SUDO chmod -R go-w,a+rX "$EXT_DIR"
fi

if [ -n "${VAULT_HOST_DIR:-}" ]; then
  "$BIN_DIR/vault" chrome connect --dir "$VAULT_HOST_DIR" >/dev/null
else
  "$BIN_DIR/vault" chrome connect >/dev/null
fi

said=""
if [ "$has_a_last_step" = yes ] && ! said=$($SUDO "$BIN_DIR/vault" part install); then
  if [ -n "$said" ]; then printf '%s\n' "$said"; fi
  exit 1
fi

echo
echo "설치했습니다."
echo "  CLI:  $COMMAND"
echo "  키:   $COMMAND key"
echo "  코드: $COMMAND otp"
echo "  확장: $EXT_DIR ($VERSION_NAME)"
found=$(command -v vault || true)
if [ "$found" != "$COMMAND" ]; then
  echo "  주의: 셸이 찾는 vault 는 ${found:-없음} 입니다. PATH 에서 $(dirname "$COMMAND") 가 앞에 오게 하세요."
fi
if [ -n "$said" ]; then printf '%s\n' "$said"; fi

prefs_loaded=no
for prefs in "$HOME/Library/Application Support/Google/Chrome/"*/"Secure Preferences"; do
  [ -f "$prefs" ] && grep -qF "\"$EXT_DIR\"" "$prefs" && prefs_loaded=yes
done
echo
if [ "$prefs_loaded" = yes ]; then
  echo "Chrome 이 이미 이 폴더에서 확장을 로드합니다. 다음에 로그인 페이지나 팝업을 열 때 새 버전($VERSION)으로"
  echo "스스로 다시 로드됩니다 (다시 로드되면 금고가 잠깁니다)."
else
  echo "처음 한 번만 Chrome 에서:"
  echo "  1. chrome://extensions → 개발자 모드 켜기 → 예전에 로드한 Chrome Vault 가 있으면 삭제"
  echo "  2. '압축해제된 확장 프로그램을 로드합니다' → ⌘⇧G 로 아래 경로 입력 → 선택"
  echo "     $EXT_DIR"
fi
