# # ---------- Builder stage ----------
# FROM node:20-alpine AS builder

# WORKDIR /app

# COPY package*.json ./
# COPY prisma ./prisma/

# RUN npm ci

# COPY . .

# ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
# RUN npx prisma generate

# RUN npm run build

# # ---------- Production stage ----------
# FROM node:20-alpine AS production

# WORKDIR /app

# COPY package*.json ./
# COPY prisma ./prisma/

# # Requires `prisma` to be in "dependencies" (not devDependencies) in package.json
# RUN npm ci --omit=dev

# RUN npx prisma generate

# COPY --from=builder /app/dist ./dist
# COPY --from=builder /app/src/mail/templates ./dist/src/mail/templates

# RUN mkdir -p logs

# RUN addgroup -g 1001 -S nodejs && \
#     adduser -S nestjs -u 1001 -G nodejs && \
#     chown -R nestjs:nodejs /app

# USER nestjs

# EXPOSE 3000

# HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
#   CMD wget -qO- http://127.0.0.1:3000/api/v1/health || exit 1

# CMD ["node", "dist/src/main.js"]

# ---------- Builder stage ----------
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci

COPY . .

ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN npx prisma generate

RUN npm run build

# ---------- Production stage ----------
FROM node:20-alpine AS production

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

# Requires `prisma` to be in "dependencies" (not devDependencies) in package.json
RUN npm ci --omit=dev

ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN npx prisma generate

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/mail/templates ./dist/src/mail/templates

RUN mkdir -p logs

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001 -G nodejs && \
    chown -R nestjs:nodejs /app

USER nestjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/v1/health || exit 1

CMD ["node", "dist/src/main.js"]