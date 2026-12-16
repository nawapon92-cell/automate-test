# Reel Studio API server (ffmpeg + Node). Deploy on Render, Railway, Fly.io, etc.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY server ./server
COPY shared ./shared
ENV PORT=8787
EXPOSE 8787
# node runs the server itself (no npm/npx/tsx wrapper processes): ~120 MB less memory.
CMD ["node", "--import", "tsx", "server/index.ts"]
