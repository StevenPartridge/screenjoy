FROM node:24.19.0-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/ packages/
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
RUN npm run site:build && npm run site:check

FROM caddy:2.11.9-alpine
COPY scripts/site/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist/site/ /srv/
USER 1000:1000
EXPOSE 8080
