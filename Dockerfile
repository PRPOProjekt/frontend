# 1. stopnja: gradnja
FROM node:24-alpine AS gradnja
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2. stopnja: samo statične datoteke in nginx, brez Node in brez pravic root
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=gradnja /src/dist/prpo-frontend/browser/ /usr/share/nginx/html/
