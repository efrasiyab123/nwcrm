FROM node:20-alpine
RUN mkdir -p /app
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile
COPY . .
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate
ENV CI_IGNORE_TYPE_ERRORS=1
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build yarn next build --webpack
# Kalıcı upload klasörü + PDFKit .afm yedek
RUN mkdir -p /app/public/uploads/private-valuations && \
    mkdir -p ".next/server/app/api/ekspertiz/private-valuations/[id]/generate-pdf/data" && \
    cp -r node_modules/pdfkit/js/data/* ".next/server/app/api/ekspertiz/private-valuations/[id]/generate-pdf/data/" 2>/dev/null || true
EXPOSE 3001
ENTRYPOINT ["sh", "scripts/docker-entrypoint.sh"]
CMD ["yarn", "start", "-p", "3001"]
