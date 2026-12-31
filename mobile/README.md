# Good Lies for iPhone and Android

Both apps are built from the same app that runs on the website, `../src/good-lies-app`. Nothing is edited twice.

**iPhone, on a Mac:** install Xcode 27 (App Store) and Node 24 (nodejs.org), then run `./iphone.sh`.
**Android:** the short way is to give Claude the signing key zip, then drag the finished app onto a new release on GitHub and publish it. The website's button follows by itself. GitHub can also do the whole thing: open Actions, pick **Release Good Lies for Android** and press **Run workflow**. It builds the app, signs it and puts it on the Releases page, and the website's button follows by itself. It needs the `ANDROID_KEY` and `ANDROID_KEY_PASSWORD` secrets, once: type `./android-key.sh `, drag the signing key zip into the window, and it gets both ready to paste. `./android.sh` opens the project in Android Studio instead, if you ever want that.

Run the same command again whenever the app changes. On a Mac, close Xcode first.

Your Apple team stays in `ios/App/Team.xcconfig`, on your Mac only. `iphone.sh` fills it in from what you picked in Xcode.

| Folder or file | What it is |
| --- | --- |
| `src/native.js` | What the phone apps add: GPS, a light tap when you mark a shot, a second copy of your rounds, sharing, the Android back button |
| `prepare.mjs` | Copies the app into `www/` and adds the part above |
| `ios/`, `android/` | The Xcode and Android Studio projects |
| `ios/App/App/LockScreen.swift`, `Hole.swift` | Yardages on the Lock Screen: GPS while the phone is locked, and the same distance math as the app |
| `ios/App/Live/` | What the Lock Screen and the Dynamic Island show |
| `android/.../YardageService.java`, `Hole.java` | The same thing on Android |

The app's ID is `io.github.knaka94.goodlies`. Once a version is uploaded to a store, that ID can't change.
The key that signs the Android app must never be added here, because this repository is public.

**Lock Screen yardages.** They show in every round. At the course they follow you with GPS, and stop when you pause or finish,
leave the course, or haven't moved for 75 minutes. In couch mode and from the mat there is no GPS to follow, so they show the spot
where you left the ball. If they don't start, the setting in the profile says why. If the yardage math in `core.js` changes, change
`Hole.swift` and `Hole.java` to match. Google Play asks for a short explanation of the location service when an app is submitted.
