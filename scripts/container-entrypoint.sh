#!/bin/sh
set -eu
if [ "$(id -u)" = 0 ]; then
  mkdir -p /app/.wrangler
  chown node:node /app/.wrangler
  # Let Wrangler resolve the Node user's home after dropping privileges.
  exec setpriv --reuid=node --regid=node --init-groups env -u HOME node /app/scripts/container-start.mjs
fi
exec node /app/scripts/container-start.mjs
