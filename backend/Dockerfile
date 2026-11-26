FROM node:26-alpine AS production

ENV NODE_ENV=production
WORKDIR /app

# Pick up Alpine security fixes released since the base image was built
RUN apk upgrade --no-cache

COPY --chown=node:node package.json package-lock.json ./
# Install the production packages, then delete npm and npx. The API only needs node at run time,
# and the npm bundled with the base image carries high-severity advisories that Trivy reports.
RUN npm ci --omit=dev \
    && npm cache clean --force \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
       /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

COPY --chown=node:node . .

USER node
EXPOSE 5000

HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:5000/api/health || exit 1

CMD ["node", "server.js"]
