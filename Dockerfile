FROM node:24-slim
WORKDIR /app
COPY package.json *.js brands.json ./
COPY public ./public
RUN mkdir /app/data && chown node:node /app/data
USER node
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
EXPOSE 3000
CMD ["node","server.js"]
