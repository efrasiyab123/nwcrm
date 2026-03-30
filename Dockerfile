FROM node:20-alpine
RUN mkdir -p /app
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile
COPY . .
RUN npx prisma generate
ENV CI_IGNORE_TYPE_ERRORS=1
RUN yarn next build --webpack
EXPOSE 3001
CMD ["yarn", "start", "-p", "3001"]