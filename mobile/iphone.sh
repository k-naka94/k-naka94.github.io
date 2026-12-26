#!/bin/bash
# Gets the newest Good Lies and opens it in Xcode. Run it again whenever the app changes.
cd "$(dirname "$0")" || exit 1
source ./tools/ready.sh
if ! xcodebuild -version >/dev/null 2>&1; then
  stop "Xcode isn't ready yet. Install it from the App Store, open it once so it can finish, then run:
    sudo xcode-select -s /Applications/Xcode.app
and start this again."
fi
v=$(xcodebuild -version | awk 'NR==1{split($2,a,".");print a[1]}')
[ "$v" -ge 27 ] || stop "This needs Xcode 27 or newer, and you have $v. Update it in the App Store, then run this again."
npm run ios --silent || stop "Something went wrong above. Copy the last few lines to Claude."
say "Xcode is opening. Pick your iPhone at the top, then press the Play button."
