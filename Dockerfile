FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund --prefer-offline --fetch-retries=5 --maxsockets=6
COPY . .
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
RUN npm run db:generate && npm run build && rm -rf /app/apps/web/.next/cache && chown -R node:node /app/apps/web/.next
ENV NODE_ENV=production
USER node
EXPOSE 3000 4000
CMD ["npm", "start", "-w", "@twiggy/api"]
