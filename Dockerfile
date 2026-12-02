# frosta-historielag.no — static Astro site
# Builds dist/ (astro + pagefind) and serves it with nginx-unprivileged (the
# proven image under Skiperator's UID-150 + readOnlyRootFilesystem; port 8080).
# Cloudflare `functions/` are not included — this is the static cluster copy.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Mainline (not stable): nginx security fixes land there first, and the
# image scan fails on any HIGH/CRITICAL finding, unfixed ones included.
# The slim variant has fewer packages, so fewer future findings; plain
# static serving needs nothing more. The base image also lags behind
# Alpine security fixes, so every package is upgraded at build time.
FROM nginxinc/nginx-unprivileged:mainline-alpine-slim
USER root
RUN apk upgrade --no-cache
USER 101
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
