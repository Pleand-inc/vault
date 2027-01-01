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

in_json() {
  printf '"%s"' "$(printf '%s' "$1" | sed 's/["\\]/\\&/g')"
}

programs="${VAULT_KEY_BIN_DIR:-$HOME/.local/bin}"
folder_of_the_helper="$(folder_of_windows LOCALAPPDATA)/vault"
system="$(folder_of_windows SystemRoot)/System32"
powershell="$system/WindowsPowerShell/v1.0/powershell.exe"
helper="$folder_of_the_helper/vault-key-presence.ps1"
start_from_windows="$folder_of_the_helper/vault-in-wsl.json"
distribution="${WSL_DISTRO_NAME:-}"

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
if [ -n "$distribution" ]; then
  printf '{"start":[%s,"-d",%s,"-u",%s,"--exec",%s]}\n' \
    "$(in_json "$(wslpath -w "$system/wsl.exe")")" "$(in_json "$distribution")" \
    "$(in_json "$(id -un)")" "$(in_json "$(cd "$programs" && pwd)/vault")" > "$start_from_windows"
else
  rm -f "$start_from_windows"
fi

echo "설치했습니다."
echo "  CLI:    $programs/vault"
echo "  키:     $programs/vault key"
echo "  도우미: $helper"
if [ -z "$distribution" ]; then
  echo "주의: WSL_DISTRO_NAME 이 없어 회사 계정 페이지가 이 vault 를 찾지 못합니다. WSL 의 셸에서 다시 설치하세요."
fi
case ":$PATH:" in
  *":$programs:"*) ;;
  *) echo "$programs 가 PATH 에 없습니다. 셸 설정에 더해 주세요." ;;
esac
found=$(command -v vault || true)
if [ -n "$found" ] && [ ! "$found" -ef "$programs/vault" ]; then
  echo "주의: PATH 에서 먼저 찾는 vault 는 $found 입니다. $programs 가 그 앞에 오게 하세요."
fi
