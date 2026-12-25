FROM node:20-alpine

WORKDIR /app

# Install root, backend, and web-app build dependencies
COPY package*.json ./
COPY backend/package*.json ./backend/
COPY web-app/package*.json ./web-app/
RUN npm ci --omit=dev && npm ci --prefix backend --omit=dev && npm ci --prefix web-app

# Copy application source
COPY server.js ./
COPY backend ./backend
COPY frontend ./frontend
COPY web-app ./web-app
RUN npm run build --prefix web-app

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5000/api/v1/health/live || exit 1

CMD ["node", "server.js"]
