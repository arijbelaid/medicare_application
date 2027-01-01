FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine
USER root
RUN apk upgrade --no-cache
USER 101
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
ENV AUTH_SERVICE_URL=http://auth-service:3001 USER_SERVICE_URL=http://user-service:3002 CARE_SERVICE_URL=http://care-service:3003
EXPOSE 8080