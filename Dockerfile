FROM node:24-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libgomp1 libstdc++6 && rm -rf /var/lib/apt/lists/*
FROM runtime AS ai
RUN mkdir -p data/ai && cd data/ai && echo '{"private":true}' > package.json && npm install --omit=optional --no-audit --no-fund --ignore-scripts --save-exact node-llama-cpp@3.22.4 @node-llama-cpp/linux-x64@3.22.4
FROM runtime AS model
COPY data/ai/relay.gguf /app/data/ai/relay.gguf
RUN echo "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db  data/ai/relay.gguf" | sha256sum -c -
FROM runtime
COPY --from=ai /app/data/ai /app/data/ai
COPY --from=model /app/data/ai/relay.gguf /app/data/ai/relay.gguf
COPY package.json agent.js copy.js intent.js server.js tms.js understand.js voice.js browser-call.js brands.json ./
COPY public ./public
RUN mkdir -p /var/lib/relay && chown node:node /var/lib/relay && chmod 700 /var/lib/relay
USER node
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/var/lib/relay LOCAL_AI=1 ENABLE_EVAL=1 VOICE_MODE=off
EXPOSE 3000
HEALTHCHECK --start-period=60s --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.js"]
