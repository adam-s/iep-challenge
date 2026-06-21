# Single-stage build that produces a container running the combined
# relay + SPA (apps/web/dist) over one port. Runs on AWS ECS Fargate.

FROM node:20-alpine
WORKDIR /app
RUN corepack enable

# Skip lifecycle scripts so apps/desktop's better-sqlite3 and electron
# postinstall (heavy native builds) don't run — we never execute that
# workspace in this container.
ENV npm_config_ignore_scripts=true

# Workspace manifests first for layer caching. Every workspace
# referenced by the lockfile must be present, even if we never build
# it, or `pnpm install --frozen-lockfile` rejects the tree.
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.base.json ./
COPY apps/relay/package.json ./apps/relay/
COPY apps/web/package.json ./apps/web/
COPY apps/desktop/package.json ./apps/desktop/
COPY apps/messages/package.json ./apps/messages/
COPY apps/messages-config-admin/package.json ./apps/messages-config-admin/
COPY apps/meetings/package.json ./apps/meetings/
COPY apps/meetings-config-admin/package.json ./apps/meetings-config-admin/
COPY packages/protocol/package.json ./packages/protocol/
COPY packages/debug/package.json ./packages/debug/
COPY packages/widgets/package.json ./packages/widgets/
COPY packages/expression/package.json ./packages/expression/
COPY packages/rights/package.json ./packages/rights/

RUN pnpm install --frozen-lockfile

# Build workspace packages consumed at runtime by the relay + SPA.
# Order: protocol + debug + widgets have no inter-deps.
COPY packages/protocol ./packages/protocol/
COPY packages/debug ./packages/debug/
COPY packages/widgets ./packages/widgets/
RUN pnpm --filter @iep/protocol --filter @iep/debug --filter @iep/widgets build

# Build the SPA so the relay can serve dist/
COPY apps/web ./apps/web/
RUN pnpm --filter @iep/web build

# Relay source — runs via tsx
COPY apps/relay ./apps/relay/

ENV NODE_ENV=production
ENV PORT=8080
ENV IEP_STATIC_DIR=/app/apps/web/dist
EXPOSE 8080

CMD ["pnpm", "--filter", "@iep/relay", "start"]
