#!/bin/bash
# One time only, on your own computer: gets your Android signing key ready to paste into GitHub, so it can build and sign Good Lies.
# Type ./android-key.sh and a space, drag the GoodLiesSigningKey zip (or its unzipped folder) into the window, then press Return.
# You type the password yourself and it stays hidden. Nothing is sent anywhere: you paste both secrets on GitHub's own page.
CERT="${CERT:-bff69210680548b82d5dbf7f713d3b275164f45e21e973467f2f597e9846d70c}" # what 1.0 and 1.1 were signed with
PAGE="https://github.com/k-naka94/k-naka94.github.io/settings/secrets/actions/new"
say() { printf '\n%s\n' "$1"; }
stop() { say "$1"; exit 1; }
if command -v pbcopy >/dev/null; then copy() { pbcopy; }; show() { open "$1"; }
elif command -v wl-copy >/dev/null; then copy() { wl-copy; }; show() { xdg-open "$1" >/dev/null 2>&1; }
elif command -v xclip >/dev/null; then copy() { xclip -selection clipboard; }; show() { xdg-open "$1" >/dev/null 2>&1; }
else stop "This needs a way to reach your clipboard. On Fedora: sudo dnf install wl-clipboard"; fi
command -v openssl >/dev/null || stop "This needs openssl, which a Mac already has. On Fedora: sudo dnf install openssl"

from="$1"
[ -n "$from" ] && [ -e "$from" ] || stop "Type ./android-key.sh and a space, drag the GoodLiesSigningKey zip into this window, then press Return."
umask 077; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
case "$from" in
  *.zip | *.ZIP) unzip -qq -o "$from" -d "$tmp" || stop "That zip didn't open. Is it the whole file?" ;;
  *) cp -R "$from" "$tmp/" ;;
esac

find "$tmp" -type f ! -name '._*' > "$tmp/.list"; key=""
while IFS= read -r f; do # a key file starts with one of these marks, whatever it is called
  mark=$(head -c 4 "$f" | od -An -tx1 | tr -d ' \n')
  if [ "${mark#3082}" != "$mark" ] || [ "$mark" = feedfeed ]; then key="$f"; break; fi
done < "$tmp/.list"
[ -n "$key" ] || stop "There's no signing key in there. Tell Claude the names of the files inside (just the names, never what's in them)."
say "Found the key: $(basename "$key")"
echo "Now its password. It's in the text file that came with the key. Copy only the password, not the note in brackets after it."
printf 'Paste the password and press Return (nothing will show): '; read -r -s pw; echo

found=$(PW="$pw" openssl pkcs12 -in "$key" -passin env:PW -nokeys -clcerts 2>/dev/null | openssl x509 -noout -fingerprint -sha256 2>/dev/null | sed 's/.*=//; s/://g' | tr 'A-F' 'a-f')
[ -n "$found" ] || stop "That password didn't open the key. Nothing was changed, so you can run this again."
[ "$found" = "$CERT" ] || stop "This key opens, but it isn't the one Good Lies 1.0 and 1.1 were signed with. Phones would refuse the update, so don't use it."
say "Yes, that's it. This is the key Good Lies 1.0 and 1.1 were signed with."

step() { # name of the secret, which one it is
  say "$2 of 2: the GitHub page is opening."
  echo "   Name:    $1"
  echo "   Secret:  click in the box and paste. It's already on your clipboard."
  echo "   Then press Add secret."
  sleep 1; show "$PAGE"
  printf 'Press Return here once GitHub has saved it. '; read -r _
}
openssl base64 -A -in "$key" | copy; step ANDROID_KEY 1
printf '%s' "$pw" | copy; step ANDROID_KEY_PASSWORD 2
printf '' | copy
say "Done, and your clipboard is clear. You never need to do this again."
echo "To release the Android app, open this page, press Run workflow, then the green Run workflow button:"
echo "https://github.com/k-naka94/k-naka94.github.io/actions/workflows/android.yml"
