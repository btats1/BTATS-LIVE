FROM mcr.microsoft.com/playwright:v1.56.1-noble
USER root
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg pulseaudio && rm -rf /var/lib/apt/lists/*
COPY package.json ./package.json
RUN npm install --omit=dev
COPY server.js ./server.js
RUN chown -R pwuser:pwuser /app
USER pwuser
ENV HOME=/home/pwuser NODE_ENV=production PORT=8787 CANVAS_WIDTH=1080 CANVAS_HEIGHT=1920 FPS=10
EXPOSE 8787
CMD ["node", "server.js"]
