# Stage 1: Build
FROM node:18-alpine AS builder

WORKDIR /app

# Accept build arg for API URL and Clerk
ARG VITE_API_URL=http://localhost:5000/api
ARG VITE_CLERK_PUBLISHABLE_KEY
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Stage 2: Production (Serve with Caddy)
FROM caddy:2-alpine

# Copy built app from builder
COPY --from=builder /app/dist /srv

# Expose port
EXPOSE 3000

# Caddy config for SPA
COPY <<EOF /etc/caddy/Caddyfile
:3000 {
  file_server
  try_files {path} /index.html
}
EOF

# Default command
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile"]
