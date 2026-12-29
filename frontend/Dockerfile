# La misma versión que en .nvmrc
FROM node:26.15.1-alpine AS compilacion
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm test && npm run build

# Se ejecuta con un usuario sin privilegios, y por eso escucha en el 8080
FROM nginxinc/nginx-unprivileged:1.30.6-alpine
# La imagen sustituye estas dos variables en las plantillas al arrancar, y solo estas
ENV API=robots-api:8000 PIARAPP_URL= NGINX_ENVSUBST_FILTER=^(API|PIARAPP_URL)$
COPY nginx/proxy.conf /etc/nginx/robots/
COPY nginx/*.template /etc/nginx/templates/
COPY --from=compilacion /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --start-interval=1s \
    CMD wget -qO /dev/null http://127.0.0.1:8080/ || exit 1
