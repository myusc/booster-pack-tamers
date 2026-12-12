# Booster Pack Tamers — one small Node container. No dependencies to install.
FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY src ./src
COPY index.html replay.html howto.html about.html manifest.webmanifest ./
COPY icons ./icons
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:8080/healthz || exit 1
CMD ["node", "server/index.js"]
