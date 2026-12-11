# Web build of the app, served by nginx. Native builds go through EAS instead.
FROM node:24-alpine AS base

WORKDIR /app
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
COPY package.json ./
RUN corepack install && pnpm --version

FROM base AS dependencies

COPY pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM base AS builder

COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
# EXPO_PUBLIC_* values are inlined into the bundle at build time, so the
# platform must pass them as build arguments (Railway does it for declared ARGs).
ARG EXPO_PUBLIC_API_URL
ARG EXPO_PUBLIC_ENV=production
RUN pnpm exec expo export --platform web --output-dir dist

FROM nginxinc/nginx-unprivileged:1.29-alpine AS runner

# API_UPSTREAM is the API origin that /api/ is proxied to, e.g.
# http://backend.railway.internal:3001 on Railway's private network.
ENV API_UPSTREAM=http://host.docker.internal:3001 \
  NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
