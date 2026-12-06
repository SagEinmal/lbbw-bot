# syntax=docker/dockerfile:1

# ---- build stage: install all dependencies, compile TypeScript, drop dev deps ----
FROM node:26-slim AS build
WORKDIR /app

# Copy only the dependency manifests first, so the (slow) install layer is
# reused from cache as long as dependencies do not change.
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# ---- runtime stage: compiled code and production dependencies only ----
FROM node:26-slim AS runtime

# HOST: Probot listens on "localhost" by default. Inside a container that is
# unreachable from outside, so the published port would not work.
# NODE_ENV=production: Probot then refuses to start without APP_ID and key.
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    LOG_FORMAT=json

WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
# package.json is needed at runtime: "type": "module" makes dist/*.js ES modules.
COPY --chown=node:node package.json ./

# The official Node image ships an unprivileged "node" user.
USER node
EXPOSE 3000

# node:slim has no curl, so use Node's built-in fetch. Probot answers GET /ping.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/ping').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/index.js"]
