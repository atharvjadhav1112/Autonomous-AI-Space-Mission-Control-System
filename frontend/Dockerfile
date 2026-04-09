# frontend/Dockerfile
# ─────────────────────────────────────────────────────────
# Stage 1: Node build  →  Stage 2: Nginx static serve
# ─────────────────────────────────────────────────────────

FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --silent

COPY . .

# Build for production — points at /api proxy via Nginx
ARG VITE_API_URL=/api
ARG VITE_WS_URL=ws://localhost/ws
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_WS_URL=$VITE_WS_URL

RUN npm run build

# ── Nginx runtime ─────────────────────────────────────────
FROM nginx:1.27-alpine AS runtime

# Remove default config
RUN rm /etc/nginx/conf.d/default.conf

# Our custom config (see nginx.conf)
COPY nginx.conf /etc/nginx/conf.d/mission.conf

# Copy built React app
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
