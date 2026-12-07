# Build from the repo root: docker build -f apps/api/Dockerfile .
FROM node:24-slim AS base
RUN npm install -g pnpm@11.22.0
WORKDIR /repo

FROM base AS prune
COPY . .
RUN npx --yes turbo@2.11.14 prune @switchflow/api --docker

FROM base AS build
COPY --from=prune /repo/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=prune /repo/out/full/ .
COPY tsconfig.base.json ./
RUN pnpm turbo run build --filter=@switchflow/api \
 && pnpm --filter=@switchflow/api deploy --prod --legacy /app

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app .
USER node
EXPOSE 8080
ENV PORT=8080
CMD ["node", "dist/main.js"]
