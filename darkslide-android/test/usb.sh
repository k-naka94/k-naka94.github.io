#!/bin/bash
# Known to stop at the delete step: this emulator's virtual camera refuses every delete, whatever readonly= or desc= say. The cause is not known, so deleting over USB still needs a real camera.
# Like device.sh, but starts its own emulator (an AVD named t) with a virtual camera on a virtual USB cable.
set -euo pipefail
cd "$(dirname "$0")/.."
T=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1); PATH="$T:$PATH"; JAR="$ANDROID_HOME/platforms/android-36/android.jar"
W=$PWD/out/usb; rm -rf $W; mkdir -p $W/{assets,classes,dex}
python3 test/device/card.py "$PHOTOS" $W/card
(cd $W/card && zip -q -0 -r ../assets/card.zip .)
aapt2 link -I "$JAR" --manifest test/device/AndroidManifest.xml -A $W/assets -o $W/test.apk
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$JAR:out/work/classes" -d $W/classes test/device/src/*.java
d8 --min-api 29 --lib "$JAR" --classpath out/work/classes --output $W/dex $(find $W/classes -name '*.class')
(cd $W/dex && zip -q ../test.apk classes.dex)
keytool -genkeypair -keystore $W/key -storepass testing -alias t -keyalg RSA -validity 30 -dname CN=test 2>/dev/null
for a in $W/test.apk out/Darkslide-unsigned.apk; do zipalign -f 4 $a $W/a.apk; apksigner sign --ks $W/key --ks-pass pass:testing --out $W/signed-$(basename $a) $W/a.apk; done
emulator -avd t -no-window -no-audio -no-boot-anim -no-snapshot -no-metrics -writable-system -gpu swiftshader_indirect -memory 3072 \
  -qemu -device qemu-xhci,id=cable -device "usb-mtp,bus=cable.0,x-root=$W/card,readonly=on" >/tmp/emulator.txt 2>&1 &
up() { timeout 100 adb wait-for-device && timeout 200 adb shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' || { tail -40 /tmp/emulator.txt; exit 1; }; }
up; sleep 8
adb root; adb wait-for-device; adb shell avbctl disable-verification || true; adb disable-verity || true; adb reboot; sleep 5; up; adb root; sleep 2; adb wait-for-device; adb remount || true
echo '<permissions><feature name="android.hardware.usb.host"/></permissions>' > $W/host.xml
adb push $W/host.xml /system/etc/permissions/android.hardware.usb.host.xml; adb reboot; sleep 5; up; sleep 10; adb root; sleep 2; adb wait-for-device
adb shell pm list features | grep usb || true; adb shell 'for d in /sys/bus/usb/devices/*; do cat $d/product $d/bInterfaceClass 2>/dev/null; done' || true; adb shell dumpsys usb > /tmp/usb.txt || true; grep -iE 'product_name|manufacturer' /tmp/usb.txt | head -5 || true
adb install -r $W/signed-Darkslide-unsigned.apk; adb install -r $W/signed-test.apk
adb logcat -c || true
timeout 300 adb shell am instrument -w -e usb 1 io.github.knaka94.darkslide.test/io.github.knaka94.darkslide.DeviceTest | tee out/device.txt || true
mkdir -p out/shots; adb pull /sdcard/Android/data/io.github.knaka94.darkslide/files/shots/. out/shots/ || true
adb shell logcat -d | grep -iE 'mtp|usb|AndroidRuntime' | tail -40 || true
echo "left on the camera:"; find $W/card -type f | wc -l
grep -q "ALL PASSED" out/device.txt
