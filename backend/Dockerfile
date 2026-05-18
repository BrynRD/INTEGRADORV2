# =============================================================================
# Dockerfile — ImprimePe Backend
#
# MULTI-STAGE BUILD:
#   Stage 1 (deps): Install only production dependencies
#   Stage 2 (app):  Copy app source + the installed deps → final image
#
# WHY MULTI-STAGE?
#   The final image has NO devDependencies (no jest, nodemon, etc.)
#   This makes production images smaller and more secure.
# =============================================================================

# ---- Stage 1: Install dependencies ----
FROM node:20-alpine AS deps

# Set working directory inside the container
WORKDIR /app

# Copy package files first (before source code).
# Docker caches each layer. If package.json hasn't changed, this layer
# is reused — npm install doesn't re-run unless dependencies change.
COPY package*.json ./

# Install ONLY production dependencies (skip jest, nodemon, etc.)
RUN npm ci --omit=dev


# ---- Stage 2: Final production image ----
FROM node:20-alpine AS app

# Security best practice: run as a non-root user
# If the app is compromised, the attacker has limited OS permissions
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

# Copy installed dependencies from stage 1
COPY --from=deps /app/node_modules ./node_modules

# Copy application source code
COPY . .

# Change ownership of files to the non-root user
RUN chown -R appuser:appgroup /app

# Switch to non-root user
USER appuser

# Document which port the app listens on (informational — actual binding is in .env)
EXPOSE 3000

# Health check: Docker will periodically hit /api/health
# If it fails 3 times in a row, the container is marked "unhealthy"
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

# Start the server
CMD ["node", "server.js"]
