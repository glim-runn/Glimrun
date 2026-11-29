# Glim: the site and the gateway server in one image.
# The server (server/src/index.js) serves the static site from STATIC_DIR and the API under /api and /v1.

# ---- build: install server dependencies ----
# Node 22: better-sqlite3 13.x requires it (on Node 20 the prebuilt binary crashes when it opens a database).
FROM node:22-bookworm-slim AS deps
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

# ---- run ----
FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=8787 STATIC_DIR=/app DATABASE_PATH=/data/glim.db
WORKDIR /app
COPY --from=deps /app/server/node_modules ./server/node_modules
COPY . .
# Same-origin live mode: the site talks to the server it is served from.
ARG GLIM_API=/
RUN sed -i "s#^  api: '',#  api: '${GLIM_API}',#" config.js && grep -q "api: '${GLIM_API}'" config.js
RUN mkdir -p /data && chown -R node:node /data
USER node
VOLUME ["/data"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/config').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/src/index.js"]
