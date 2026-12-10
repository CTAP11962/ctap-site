# Simple container for the CTAP site.
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
# Tools to build the database driver if no ready-made version exists for this machine
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json .npmrc ./
RUN npm install --omit=dev
COPY . .
ENV DATA_DIR=/var/data PORT=3000
RUN mkdir -p /var/data
EXPOSE 3000
CMD ["node", "server.js"]
