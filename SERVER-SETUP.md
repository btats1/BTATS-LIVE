# BTATS LIVE — TikAlert server compositor (experimental)

This folder adds the missing server-side path for web overlays. The iPhone sends the clean game capture to MediaMTX; Chromium renders each enabled HTTPS widget (including TikAlert) on a transparent canvas; FFmpeg combines that canvas with the phone video and mixes Chromium widget audio with the phone audio before forwarding to TikTok.

## Important

- This is an experimental server pipeline, not a guarantee of TikTok acceptance or a production-ready hosted service.
- You need a Linux VPS with Docker Compose, enough CPU for Chromium + FFmpeg, a public TCP port 1935 for phone ingest, and HTTPS in front of the compositor API (port 8787).
- TikTok must provide an RTMP server URL and stream key for your account.
- The included compose setup is portrait 1080×1920 at 10 overlay captures/second. This can use substantial CPU/RAM. Start with a VPS of at least 4 vCPU and 8 GB RAM; increase resources if frames drop.
- Never publish your TikTok stream key or `BTATS_COMPOSITOR_TOKEN`. Do not commit `.env`.

## Deploy

1. Copy `.env.example` to `.env` and set `BTATS_COMPOSITOR_TOKEN` to a long random secret.
2. Run `docker compose up -d --build` in the project root.
3. Put the compositor API behind HTTPS (for example, a reverse proxy) and keep port 8787 private/firewalled to trusted clients where possible.
4. In the app's iOS broadcast panel enter:
   - **Compositor API URL**: your HTTPS API base URL (no trailing slash).
   - **Compositor Token**: the same secret from `.env`.
   - **Phone RTMP Ingest URL**: `rtmp://YOUR_VPS_HOST:1935/live`.
   - **Ingest key**: `btats`.
   - **TikTok RTMP Server URL**: the server URL TikTok gave you (base URL, without the stream key).
   - **TikTok Stream Key**: the private key TikTok gave you.
5. Save/enable the TikAlert source in Overlay Studio, then start the broadcast. The server waits for the phone's RTMP input and then starts the composite output.

## API

- `GET /health` — service status (does not reveal stream keys).
- `POST /configure` — authenticated JSON `{ outputUrl, outputKey, width, height, sources }`.
- `POST /start` — authenticated; waits for the phone publisher to connect.
- `POST /stop` — authenticated; stops forwarding.

All API requests except `/health` require `Authorization: Bearer <BTATS_COMPOSITOR_TOKEN>`.

## Limitations / troubleshooting

- The current server captures the widget page as a transparent PNG at up to 10 FPS. Very fast animations may look less smooth than a native browser source.
- Widget audio is routed through the container's PulseAudio null sink and mixed with the phone's game audio. If the widget is silent, inspect `docker compose logs -f compositor` and confirm the widget allows autoplay.
- Some websites block headless browsers, require cookies/login, or disallow iframe embedding. Those widgets may not render.
- This version forwards the phone's audio plus Chromium widget audio. It does not yet provide multi-scene switching or per-widget audio controls.
- If TikTok rejects the output, verify the exact RTMP URL/key, account live permissions, and outbound network access from the VPS.
- If FFmpeg exits, check `GET /health` and `docker compose logs -f compositor`.
