# Voice Ustaad
# Stage 1 builds the web app. Stage 2 serves it with a small Node server.
# No secrets are needed at build time, and none are needed to run. One optional
# feature (internet answers) reads INTERNET_ANSWERS_API_KEY from the environment
# at run time; the key is never written into the image.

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
# The commit shown as the app's version (there is no .git in the image). Optional.
ARG BUILD_COMMIT=
ENV BUILD_COMMIT=${BUILD_COMMIT}
RUN npm run build
# The web app is now a bundle in dist/. Keep only what the server itself needs
# at run time (the Anthropic SDK, used when a key is set).
RUN npm prune --omit=dev --no-audit --no-fund

FROM node:22-alpine AS run
ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Every server module (tests are .ts and stay out), so a new module can never be left behind.
COPY server/*.mjs ./server/
# Real shops are kept here (a volume in docker-compose.yml), owned by the user the server runs as.
ENV SHOP_DATA_DIR=/data/shops
RUN mkdir -p /data/shops && chown -R node:node /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" || exit 1
CMD ["node", "server/serve.mjs"]
