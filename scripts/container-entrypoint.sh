#!/bin/sh
set -eu
if [ "$(id -u)" = 0 ]; then
  mkdir -p /app/.wrangler
  chown node:node /app/.wrangler
  exec setpriv --reuid=node --regid=node --init-groups node /app/scripts/container-start.mjs
fi
exec node /app/scripts/container-start.mjs
