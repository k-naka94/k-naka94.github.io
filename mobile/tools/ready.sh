# Shared by iphone.sh and android.sh: check Node, get the newest version, fetch the parts
say() { printf '\n%s\n\n' "$1"; }
stop() { say "$1"; exit 1; }
command -v node >/dev/null 2>&1 || stop "Node isn't installed yet. Get the LTS version from https://nodejs.org, then open a new Terminal window and run this again."
[ "$(node -p 'parseInt(process.versions.node)')" -ge 24 ] || stop "This needs Node 24 or newer, and you have $(node -v). Get the LTS version from https://nodejs.org, then run this again."
say "Getting the newest version..."
git pull --rebase --autostash --quiet || say "Couldn't get the newest version, so this uses the copy you have."
npm ci --no-fund --no-audit --loglevel=error || stop "The parts didn't download. Check your connection and run this again."
