# ---- Étape 1 : build React (Vite) ----
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# ---- Étape 2 : Nginx (statique + reverse proxy vers les microservices) ----
# image Nginx sans root : écoute sur le port 8080
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
# Les fichiers *.template sont traités avec envsubst au démarrage
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
ENV AUTH_SERVICE_URL=http://auth-service:3001 USER_SERVICE_URL=http://user-service:3002 CARE_SERVICE_URL=http://care-service:3003
EXPOSE 8080
