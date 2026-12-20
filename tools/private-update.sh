#!/bin/bash
set -euo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
private="$HOME/doctrina-private"
config="$HOME/doctrina-private-config"
label="dev.elpepo.doctrina-private"
plist="$HOME/Library/LaunchAgents/$label.plist"
port=3301
node_bin="$HOME/.nvm/versions/node/v24.22.1/bin"
export PATH="$node_bin:$PATH"

mkdir -p "$private/logs"
launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
rsync -a --delete \
  --exclude .git --exclude node_modules --exclude .next --exclude /tmp --exclude .playwright-mcp \
  --exclude .env.local --exclude /logs --exclude /build.log --exclude /data/raw/src/navarra \
  "$repo/" "$private/"
install -m 600 "$config/env" "$private/apps/web/.env.local"
cd "$private"
npm ci --no-audit --no-fund
LEAN_BUILD=1 npm run build -w @doctrina/web > "$private/build.log" 2>&1 || { tail -30 "$private/build.log"; exit 1; }

cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$label</string>
<key>ProgramArguments</key><array><string>$node_bin/node</string><string>$private/node_modules/next/dist/bin/next</string><string>start</string><string>-p</string><string>$port</string><string>-H</string><string>127.0.0.1</string></array>
<key>WorkingDirectory</key><string>$private/apps/web</string>
<key>EnvironmentVariables</key><dict><key>PATH</key><string>$node_bin:/opt/homebrew/bin:/usr/bin:/bin</string><key>NODE_ENV</key><string>production</string></dict>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key><true/>
<key>ThrottleInterval</key><integer>10</integer>
<key>StandardOutPath</key><string>$private/logs/$label.log</string>
<key>StandardErrorPath</key><string>$private/logs/$label.log</string>
</dict></plist>
PLIST
launchctl bootstrap "gui/$(id -u)" "$plist"
for _ in $(seq 60); do
  curl -s -o /dev/null "http://127.0.0.1:$port/es" && break
  sleep 1
done

token="$(sed -n 's/^PRIVATE_ACCESS_TOKEN=//p' "$config/env")"
jar="$(mktemp)"
trap 'rm -f "$jar"' EXIT
local_url="http://127.0.0.1:$port"
check() {
  if [ "$2" = "$3" ]; then echo "ok   $1 ($2)"; else echo "FAIL $1: got $2, expected $3"; failed=1; fi
}
failed=0
check "no link" "$(curl -s -o /dev/null -w '%{http_code}' "$local_url/es")" 404
check "wrong link" "$(curl -s -o /dev/null -w '%{http_code}' "$local_url/es?acceso=wrong")" 404
check "the link" "$(curl -s -o /dev/null -c "$jar" -H 'X-Forwarded-Proto: https' -w '%{http_code}' "$local_url/es?acceso=$token")" 303
cookie="doctrina_acceso=$(awk '/doctrina_acceso/ {print $7}' "$jar")"
check "reader with the cookie" "$(curl -s -o /dev/null -H "Cookie: $cookie" -w '%{http_code}' "$local_url/es/biblia/genesis/1")" 200
check "extra edition in the reader" "$(curl -s -H "Cookie: $cookie" "$local_url/es/biblia/genesis/1" | grep -c 'Navarra' | tr -d ' ' | sed 's/^[1-9][0-9]*$/yes/')" yes
check "public site has no extra edition" "$(curl -s http://127.0.0.1:3300/es/biblia/genesis/1 | grep -c 'Navarra' | tr -d ' ')" 0
exit "$failed"
