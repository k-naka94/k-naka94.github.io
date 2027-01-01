#!/bin/bash
# Builds the app and its device test, and runs both on the connected emulator. PHOTOS is a folder of JPEGs. Never run it on your own phone: it clears a memory card.
set -euo pipefail
cd "$(dirname "$0")/.."
[ "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1 ] || [ "$(adb shell getprop ro.boot.qemu | tr -d '\r')" = 1 ] || { echo "This only runs on an emulator."; exit 1; }
T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); PATH="$T:$PATH"; JAR="$ANDROID_HOME/platforms/android-36/android.jar"
W=out/device; rm -rf $W; mkdir -p $W/{assets,classes,dex}
python3 test/device/card.py "$PHOTOS" $W/card
(cd $W/card && zip -q -0 -r ../assets/card.zip .)
aapt2 link -I "$JAR" --manifest test/device/AndroidManifest.xml -A $W/assets -o $W/test.apk
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$JAR:out/work/classes" -d $W/classes test/device/src/*.java
d8 --min-api 29 --lib "$JAR" --classpath out/work/classes --output $W/dex $(find $W/classes -name '*.class')
(cd $W/dex && zip -q ../test.apk classes.dex)
[ -f $W/key ] || keytool -genkeypair -keystore $W/key -storepass testing -alias t -keyalg RSA -validity 30 -dname CN=test 2>/dev/null
for a in test.apk ../Darkslide-unsigned.apk; do zipalign -f 4 $W/$a $W/a.apk; apksigner sign --ks $W/key --ks-pass pass:testing --out $W/signed-$(basename $a) $W/a.apk; done
adb install -r $W/signed-Darkslide-unsigned.apk; adb install -r $W/signed-test.apk
adb root || true; adb wait-for-device; sleep 3
adb shell settings put global window_animation_scale 1
adb shell mkdir -p /data/local/tmp/card
adb shell sm set-virtual-disk true || true; sleep 4
DISK=$(adb shell sm list-disks | tr -d '\r' | head -1); echo "disk: $DISK"
if [ -n "$DISK" ]; then
  adb shell sm partition "$DISK" public; sleep 8
  adb shell sm list-volumes all
  U=$(adb shell sm list-volumes public | tr -d '\r' | grep ' mounted ' | head -1 | awk '{print $3}'); echo "card: $U"
  adb push $W/card/DCIM /data/local/tmp/card/ | tail -1; adb shell "mkdir -p /mnt/media_rw/$U/DCIM; cp -r /data/local/tmp/card/* /mnt/media_rw/$U/DCIM/"; adb shell "ls /mnt/media_rw/$U/DCIM; ls /mnt/media_rw/$U/DCIM/* | wc -l"
fi
adb shell logcat -c || true
timeout 420 adb shell am instrument -w io.github.knaka94.darkslide.test/io.github.knaka94.darkslide.DeviceTest | tee out/device.txt || true
mkdir -p out/shots; adb pull /sdcard/Android/data/io.github.knaka94.darkslide/files/shots/. out/shots/ || true
adb shell logcat -d -b crash,main '*:E' > out/shots/errors.txt || true
grep -q "ALL PASSED" out/device.txt
