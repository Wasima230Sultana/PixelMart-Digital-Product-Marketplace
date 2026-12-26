# Production API image — private local disk storage, no Cloudflare R2.
# Build from the repository root:
#   docker build -f apps/server/Dockerfile -t pixelmart-api .
FROM node:24-alpine

WORKDIR /app

# Install all npm workspaces (tsx is used to run the TypeScript API in production).
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci

# Only the API and shared types are needed at runtime.
COPY apps/server apps/server
COPY packages/shared packages/shared

# Digital files are written to this private directory; mount a persistent
# volume here at runtime. It is never exposed as a static web path.
ENV NODE_ENV=production \
    PORT=4000 \
    STORAGE_PROVIDER=local \
    LOCAL_STORAGE_DIR=/data/pixelmart-storage
RUN mkdir -p /data/pixelmart-storage && chown -R node:node /data

USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "run", "start", "--workspace", "apps/server"]
