# OnTetri demo server. Runs the TypeScript source directly with tsx (no build step), like `npm start`.
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
# tsx lives in devDependencies and is needed at runtime, so install everything.
RUN npm ci --include=dev && npm cache clean --force
COPY . .
# Orders, chats and the ledger are a JSON snapshot here; mount a volume at /data to keep them across deploys.
ENV DATA_DIR=/data
RUN mkdir -p /data
# Runs as root: Railway mounts volumes owned by root, so a non-root user can't write /data/store.json.
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npm", "start"]
