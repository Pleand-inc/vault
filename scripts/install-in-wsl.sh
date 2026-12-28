#!/bin/sh
set -eu
exec < /dev/null
cd "$(dirname "$0")/.."

folder_of_windows() {
  wslpath "$(cmd.exe /d /c "echo %$1%" 2>/dev/null | tr -d '\r')"
}

in_single_quotes() {
  printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"
}

programs="${VAULT_KEY_BIN_DIR:-$HOME/.local/bin}"
folder_of_the_helper="$(folder_of_windows LOCALAPPDATA)/vault"
powershell="$(folder_of_windows SystemRoot)/System32/WindowsPowerShell/v1.0/powershell.exe"
helper="$folder_of_the_helper/vault-key-presence.ps1"

if [ ! -x "$powershell" ]; then
  echo "Windows PowerShell 을 찾지 못했습니다: $powershell" >&2
  exit 1
fi

cargo build --release --locked --package vault

mkdir -p "$programs" "$folder_of_the_helper"
for folder in "$programs" "$folder_of_the_helper"; do
  file_of_a_try=$(mktemp "$folder/vault-may-write-here.XXXXXX")
  rm "$file_of_a_try"
done
cp crates/vault/presence/main.ps1 "$helper"
install -m 0755 target/release/vault "$programs/vault"
{
  echo '#!/bin/sh'
  printf 'exec %s -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File %s "$@"\n' \
    "$(in_single_quotes "$powershell")" "$(in_single_quotes "$(wslpath -w "$helper")")"
} > "$programs/vault-key-presence"
chmod 0755 "$programs/vault-key-presence"
rm -f "$programs/vault-key"

echo "설치했습니다."
echo "  CLI:    $programs/vault"
echo "  키:     $programs/vault key"
echo "  도우미: $helper"
case ":$PATH:" in
  *":$programs:"*) ;;
  *) echo "$programs 가 PATH 에 없습니다. 셸 설정에 더해 주세요." ;;
esac
found=$(command -v vault || true)
if [ -n "$found" ] && [ ! "$found" -ef "$programs/vault" ]; then
  echo "주의: PATH 에서 먼저 찾는 vault 는 $found 입니다. $programs 가 그 앞에 오게 하세요."
fi
