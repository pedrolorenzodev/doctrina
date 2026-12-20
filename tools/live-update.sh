#!/bin/bash
set -euo pipefail

repo="$(cd "$(dirname "$0")/.." && pwd)"
live="$HOME/doctrina-live"
web_service="gui/$(id -u)/dev.elpepo.doctrina-web"
export PATH="$HOME/.nvm/versions/node/v24.22.1/bin:$PATH"

launchctl bootout "$web_service" 2>/dev/null || true
# GUARD: the navarra excludes keep the private edition out of the public copy (GOTCHAS).
rsync -a --delete \
  --exclude .git --exclude node_modules --exclude .next --exclude /tmp --exclude .playwright-mcp \
  --exclude .env.local --exclude /logs --exclude /build.log \
  --exclude '/data/corpus/bibles/navarra*' --exclude /data/raw/src/navarra \
  "$repo/" "$live/"
cd "$live"
npm ci --no-audit --no-fund
LEAN_BUILD=1 npm run build -w @doctrina/web > "$live/build.log" 2>&1 || { tail -30 "$live/build.log"; exit 1; }
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/dev.elpepo.doctrina-web.plist"
sleep 5
curl -s -o /dev/null -w "doctrina.elpepo.dev/es → %{http_code}\n" https://doctrina.elpepo.dev/es
