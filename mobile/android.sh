#!/bin/bash
# Gets the newest Good Lies and opens it in Android Studio. Run it again whenever the app changes.
cd "$(dirname "$0")" || exit 1
source ./tools/ready.sh
if [ "$(uname)" = Darwin ] && [ ! -d "/Applications/Android Studio.app" ] && [ ! -d "$HOME/Applications/Android Studio.app" ]; then
  stop "Android Studio isn't installed yet. Get it from https://developer.android.com/studio, open it once so it can finish, then run this again."
fi
npm run android --silent || stop "Something went wrong above. Copy the last few lines to Claude."
say "Android Studio is opening. The first time, give it a few minutes to download what it needs."
