# ---------- Stage 1: Dependencies ----------
FROM node:22-alpine AS builder

WORKDIR /app

# Build tools in case sqlite3 needs native compilation on musl
RUN apk add --no-cache python3 make g++

COPY package*.json ./

RUN npm ci --omit=dev

# ---------- Stage 2: Production ----------
FROM node:22-alpine AS production

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000
ENV HOST=0.0.0.0
ENV DB_PATH=/app/data/monthly-exp.db

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY src ./src

RUN mkdir -p /app/data && chown -R node:node /app

USER node

VOLUME ["/app/data"]

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:5000/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/server.js"]
