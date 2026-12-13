FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node . .
RUN --mount=type=cache,target=/root/.npm \
    --mount=type=secret,id=build_ca \
    if [ -f /run/secrets/build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/build_ca; fi && \
    npm ci --no-audit --no-fund && npm run build && npm prune --omit=dev --no-audit --no-fund
USER node
EXPOSE 3000
CMD ["sh","-c","npm run migrate && exec npm start"]
