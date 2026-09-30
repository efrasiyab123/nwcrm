FROM node:24-alpine
RUN mkdir -p /app
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate
# Build workers need more heap than Node's automatic limit on the Jenkins host.
# Keep this build-only so the running CRM does not inherit a larger heap limit.
ARG NODE_BUILD_HEAP_MB=3072
RUN NODE_OPTIONS="--max-old-space-size=${NODE_BUILD_HEAP_MB}" DATABASE_URL=postgresql://build:build@localhost:5432/build npm run build
# Kalıcı upload klasörü + PDFKit .afm yedek
RUN mkdir -p /app/public/uploads/private-valuations && \
    mkdir -p ".next/server/app/api/ekspertiz/private-valuations/[id]/generate-pdf/data" && \
    cp -r node_modules/pdfkit/js/data/* ".next/server/app/api/ekspertiz/private-valuations/[id]/generate-pdf/data/" 2>/dev/null || true
EXPOSE 3001
ENTRYPOINT ["sh", "scripts/docker-entrypoint.sh"]
CMD ["npm", "run", "start", "--", "-p", "3001"]
