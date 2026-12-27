#!/bin/sh
source='@SOURCE@'
app=$(dirname "$0")
case "$1 $2" in
  'version ')
    echo '@VERSION@'
    ;;
  'update source')
    echo "업데이트 출처: ${source:-없음}${source:+ (기본값)}"
    echo "토큰: 없음 (출처가 막혀 있으면 vault update source --token)"
    ;;
  'update --apply')
    mkdir -p "$app/update/1"
    "$3" /SILENT "/LOG=$app/update/1/setup.log" </dev/null >/dev/null 2>&1 &
    ;;
  chrome-extension://*)
    echo $$ > "$app/host"
    while :; do sleep 0.1; done
    ;;
esac
