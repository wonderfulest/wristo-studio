FROM mcr.microsoft.com/playwright:v1.60.0-noble
WORKDIR /srv/palette
COPY node_modules ./node_modules
COPY assets ./dist-palette/assets
COPY palette-worker/index.html ./dist-palette/palette-worker/index.html
COPY browser.mjs server.mjs test.mjs ./
USER pwuser
CMD ["node","server.mjs"]
