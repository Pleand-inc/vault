#!/bin/sh
set -eu
for word in "$@"; do
  case "$word" in
    /LOG=*) log=${word#/LOG=} ;;
  esac
done
app="$ProgramFiles/vault"
events="$GITHUB_OF_THE_TESTS/events"
write_the_end() {
  echo "$1" >> "$log"
  echo "Log closed." >> "$log"
}
if [ "$1" = /SILENT ] && [ -e "$GITHUB_OF_THE_TESTS/update-fails" ]; then
  write_the_end "Installation process failed."
  exit 1
fi
if [ -e "$app/host" ]; then
  kill "$(cat "$app/host")"
  rm "$app/host"
  echo "the host ended" >> "$events"
fi
new=$(mktemp -d)
sed '1,/^exit 0$/d' "$0" | base64 --decode | tar -xzf - -C "$new"
mkdir -p "$app"
rm -rf "$app/extension"
mv "$new/extension" "$app/extension"
mv "$new/vault" "$app/vault.exe"
[ "$1" != /SILENT ] || echo "the update was applied" >> "$events"
write_the_end "Installation process succeeded."
exit 0
