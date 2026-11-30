FROM node:22.16.0-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libatomic1 util-linux \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV CLOUDFLARE_CF_FETCH_ENABLED=false WRANGLER_SEND_METRICS=false WRANGLER_WRITE_LOGS=false
COPY package.json package-lock.json .npmrc ./
RUN npm ci --include=dev --include=optional --no-audit --no-fund
COPY . .
RUN npm test && npm run build && mkdir -p .wrangler/state .sites-runtime && chown -R node:node /app
USER node
EXPOSE 5173
VOLUME ["/app/.wrangler"]
CMD ["sh", "scripts/container-entrypoint.sh"]
