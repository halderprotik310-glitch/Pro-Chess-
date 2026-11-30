FROM node:22-bookworm-slim

WORKDIR /app

# Install build essentials for better-sqlite3 native compilation if needed
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .

RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

# Persist SQLite database in /app/data when mounted as a volume
VOLUME ["/app/data"]

CMD ["npm", "start"]
