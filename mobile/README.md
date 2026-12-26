# Good Lies for iPhone and Android

Both apps are built from the same app that runs on the website, `../src/good-lies-app`. Nothing is edited twice.

**iPhone, on a Mac:** install Xcode 27 (App Store) and Node 24 (nodejs.org), then run `./iphone.sh`.
**Android:** install Android Studio and Node 24, then run `./android.sh`.

Run the same command again whenever the app changes.

| Folder or file | What it is |
| --- | --- |
| `src/native.js` | What the phone apps add: GPS, a light tap when you mark a shot, a second copy of your rounds, sharing, the Android back button |
| `prepare.mjs` | Copies the app into `www/` and adds the part above |
| `ios/`, `android/` | The Xcode and Android Studio projects |

The app's ID is `io.github.knaka94.goodlies`. Once a version is uploaded to a store, that ID can't change.
The key that signs the Android app must never be added here, because this repository is public.
