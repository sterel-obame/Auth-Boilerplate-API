# STAGE 1: Build
FROM node:20-alpine AS builder

WORKDIR /app

# Copie package.json et pnpm-lock.yaml (ou package-lock.json)
COPY package*.json ./

# Installe les dépendances
RUN npm ci --only=production

# Copie le code source
COPY . .

# Build l'application
RUN npm run build

# STAGE 2: Production
FROM node:20-alpine AS production

WORKDIR /app

# Crée un utilisateur non-root (sécurité)
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nestjs -u 1001

# Copie les dépendances et le build
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./

# Passe à l'utilisateur non-root
USER nestjs

# Expose le port
EXPOSE 3000

# Démarre l'application
CMD ["npm", "run", "start:prod"]