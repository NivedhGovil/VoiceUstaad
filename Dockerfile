# Voice Ustaad
# Stage 1 builds the web app. Stage 2 serves it with a tiny Node server.
# No secrets are needed at build time or at run time.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Optional: if you build behind a TLS-inspecting corporate proxy, pass its CA
# certificate as a build secret named "npm_ca" (see README). Otherwise this
# line simply runs "npm ci".
RUN --mount=type=secret,id=npm_ca \
    if [ -s /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
    npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-alpine AS run
ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY server ./server
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" || exit 1
CMD ["node", "server/serve.mjs"]
