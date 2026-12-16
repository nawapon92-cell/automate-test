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
CMD ["npx", "tsx", "server/index.ts"]
