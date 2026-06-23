FROM node:20-alpine
RUN mkdir -p /app
WORKDIR /app
ARG DATABASE_URL=postgresql://postgres:postgres@localhost:5432/nwcrm?schema=public
ENV DATABASE_URL=$DATABASE_URL
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile
COPY . .
RUN npx prisma generate
ENV CI_IGNORE_TYPE_ERRORS=1
RUN yarn next build --webpack
# Kalıcı upload klasörü + PDFKit .afm yedek
RUN mkdir -p /app/public/uploads/private-valuations && \
    mkdir -p ".next/server/app/api/ekspertiz/private-valuations/[id]/generate-pdf/data" && \
    cp -r node_modules/pdfkit/js/data/* ".next/server/app/api/ekspertiz/private-valuations/[id]/generate-pdf/data/" 2>/dev/null || true
EXPOSE 3001
CMD ["yarn", "start", "-p", "3001"]