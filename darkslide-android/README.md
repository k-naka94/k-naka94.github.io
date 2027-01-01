# Darkslide for Android

Loads photos from a camera or memory card, groups them by the day they were taken, and imports the ones you pick. The Android version of [Darkslide](https://k-naka94.github.io/darkslide/). GNU GPL 3, see LICENSE.

It has no internet permission and no storage permission. Photos come in through the camera you connect or the folder you choose, and go to Pictures/Darkslide, by year and month.

- `./build.sh` builds it. It needs a JDK and an Android SDK (platform 36 and build tools), and downloads nothing else.
- `test/logic.sh` checks the rules that matter most, such as what may be deleted, against a pretend camera.
- `PHOTOS=folder/of/jpegs test/device.sh` runs the app on an emulator with a pretend camera and a virtual card. Never run it on a phone you use.
- `test/usb.sh` does the same over a virtual USB cable. It stops at deleting, because the virtual camera refuses. Deleting over USB and everything else still needs a try with a real camera.

To install your own build, sign it with your own key: `KEY=key.p12 KEY_PASSWORD_FILE=password.txt ./build.sh`. Keys never belong in this folder.
