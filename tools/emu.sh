# emulator yordamchisi: sh tools/emu.sh shot NOM | tap X Y | text MATN | key KOD
A=~/AppData/Local/Android/Sdk/platform-tools/adb.exe
case "$1" in
  shot) $A exec-out screencap -p > ~/usta-nazorat/data/shots/$2.png ;;
  tap) $A shell input tap $2 $3 ;;
  text) $A shell input text "$2" ;;
  key) $A shell input keyevent $2 ;;
esac
